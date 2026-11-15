import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

// ============================================================
// meta-auto-reply — 인스타/페북/스레드 게시물 댓글 AI 자동답변 (2026-11-15)
//   youtube-auto-reply 패턴 복제. 우리가 발행한 글(marketing_published_posts)의 댓글만 감시.
//   제품/견적 문의면 통일 멘트(홈페이지+챗봇+담당매니저 인계), 아니면 가벼운 감사 답글.
//   토큰은 marketing_social_config.config(access_token + ig_user_id/page_id/threads_user_id).
//   답변 dedup = marketing_comment_replies(platform, comment_id).
//   [호출] pg_cron 10분마다 POST {action:'check_comments'}. body {dryRun?:true} 로 미리보기.
// ============================================================

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GRAPH = "https://graph.facebook.com/v19.0";
const THREADS = "https://graph.threads.net/v1.0";
const META_PLATFORMS = ["instagram", "facebook", "threads"];

serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANTHROPIC_KEY = Deno.env.get("ANTHROPIC_API_KEY") || "";
    const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

    try {
        const body = await req.json().catch(() => ({}));
        const dryRun = body.dryRun === true;

        // 통일 답변 설정
        const { data: cfg } = await sb.from("marketing_reply_config").select("*").eq("id", 1).maybeSingle();
        if (!cfg) return jsonRes({ error: "marketing_reply_config 미설정" });
        if (!cfg.auto_reply_enabled && !dryRun) {
            return jsonRes({ message: "auto_reply disabled", replies: [] });
        }
        const homeUrl = cfg.homepage_url || "https://www.cafe2626.com";

        const out: any[] = [];
        for (const platform of META_PLATFORMS) {
            try {
                const { data: pconf } = await sb.from("marketing_social_config")
                    .select("enabled, config").eq("platform", platform).maybeSingle();
                if (!pconf || !pconf.enabled) { out.push({ platform, skipped: "not enabled" }); continue; }
                const token = pconf.config?.access_token;
                if (!token) { out.push({ platform, skipped: "no token" }); continue; }

                // 최근 발행글 (이 플랫폼) — 최근 25개만 감시 (오래된 글 댓글은 무시)
                const { data: posts } = await sb.from("marketing_published_posts")
                    .select("post_id").eq("platform", platform)
                    .order("created_at", { ascending: false }).limit(25);
                if (!posts || posts.length === 0) { out.push({ platform, skipped: "no posts" }); continue; }

                for (const p of posts) {
                    const comments = await fetchComments(platform, p.post_id, token);
                    for (const c of comments) {
                        if (!c.id || !c.text) continue;
                        // 이미 답변?
                        const { data: existing } = await sb.from("marketing_comment_replies")
                            .select("id").eq("platform", platform).eq("comment_id", c.id).limit(1).maybeSingle();
                        if (existing) continue;

                        // 의도 분류 (문의 여부 + 언어)
                        const cls = await classify(c.text, ANTHROPIC_KEY);
                        const lang = cls.lang || "en";
                        const tmpl = cls.inquiry
                            ? (cfg[`product_reply_${lang}`] || cfg.product_reply_en || cfg.product_reply_ko)
                            : (cfg[`generic_reply_${lang}`] || cfg.generic_reply_en || cfg.generic_reply_ko);
                        const replyText = String(tmpl || "Thank you! 😊").replace(/\{url\}/g, homeUrl);

                        if (dryRun) {
                            out.push({ platform, post_id: p.post_id, comment: c.text.slice(0, 80), inquiry: cls.inquiry, lang, reply: replyText, dryRun: true });
                            continue;
                        }

                        const ok = await postReply(platform, c.id, replyText, token, pconf.config);
                        await sb.from("marketing_comment_replies").insert({
                            platform, video_id: p.post_id, comment_id: c.id,
                            comment_text: c.text.slice(0, 500), reply_text: replyText,
                        });
                        out.push({ platform, post_id: p.post_id, comment: c.text.slice(0, 80), inquiry: cls.inquiry, replied: ok });
                        await new Promise((r) => setTimeout(r, 500));
                    }
                }
            } catch (e) {
                out.push({ platform, error: String((e as any)?.message || e) });
            }
        }
        return jsonRes({ message: "done", dryRun, results: out });
    } catch (error: any) {
        console.error("meta-auto-reply error:", error);
        return jsonRes({ error: String(error?.message || error) });
    }
});

// 플랫폼별 댓글 조회 → [{id, text, username}]
async function fetchComments(platform: string, postId: string, token: string): Promise<any[]> {
    try {
        if (platform === "instagram") {
            const r = await fetch(`${GRAPH}/${postId}/comments?fields=id,text,username&access_token=${token}`);
            const d = await r.json();
            return (d.data || []).map((x: any) => ({ id: x.id, text: x.text || "", username: x.username || "" }));
        }
        if (platform === "facebook") {
            const r = await fetch(`${GRAPH}/${postId}/comments?fields=id,message,from&access_token=${token}`);
            const d = await r.json();
            return (d.data || []).map((x: any) => ({ id: x.id, text: x.message || "", username: x.from?.name || "" }));
        }
        if (platform === "threads") {
            const r = await fetch(`${THREADS}/${postId}/replies?fields=id,text,username&access_token=${token}`);
            const d = await r.json();
            return (d.data || []).map((x: any) => ({ id: x.id, text: x.text || "", username: x.username || "" }));
        }
    } catch (e) { console.error("fetchComments", platform, e); }
    return [];
}

// 플랫폼별 답글 게시
async function postReply(platform: string, commentId: string, message: string, token: string, config: any): Promise<boolean> {
    try {
        if (platform === "instagram") {
            const r = await fetch(`${GRAPH}/${commentId}/replies`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message, access_token: token }),
            });
            return r.ok;
        }
        if (platform === "facebook") {
            const r = await fetch(`${GRAPH}/${commentId}/comments`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message, access_token: token }),
            });
            return r.ok;
        }
        if (platform === "threads") {
            // 2단계: reply 컨테이너 생성 → 발행
            const uid = config?.threads_user_id;
            if (!uid) return false;
            const createRes = await fetch(`${THREADS}/${uid}/threads`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ media_type: "TEXT", text: message, reply_to_id: commentId, access_token: token }),
            });
            const cd = await createRes.json();
            if (!cd.id) return false;
            const pubRes = await fetch(`${THREADS}/${uid}/threads_publish`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ creation_id: cd.id, access_token: token }),
            });
            return pubRes.ok;
        }
    } catch (e) { console.error("postReply", platform, e); }
    return false;
}

// 댓글 의도 분류 (Anthropic Haiku) → {inquiry, lang}
async function classify(text: string, apiKey: string): Promise<{ inquiry: boolean; lang: string }> {
    if (!apiKey) return { inquiry: /문의|가격|견적|얼마|구매|주문|price|quote|how much|order|inquiry|問い合わせ|見積/i.test(text), lang: guessLang(text) };
    try {
        const r = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
            body: JSON.stringify({
                model: "claude-haiku-4-5",
                max_tokens: 60,
                system: "You classify a social-media comment on a Korean wholesale printing company's post (honeycomb board displays, banners, paper stands, large paper products). Output ONLY compact JSON: {\"inquiry\":true|false,\"lang\":\"ko|ja|en\"}. inquiry=true ONLY if it asks about product/price/quote/order/how-to-buy/custom work. lang = the comment's language (ko/ja/en; default en).",
                messages: [{ role: "user", content: text.slice(0, 500) }],
            }),
        });
        const d = await r.json();
        const txt = d?.content?.[0]?.text || "";
        const m = txt.match(/\{[\s\S]*\}/);
        if (m) { const j = JSON.parse(m[0]); return { inquiry: !!j.inquiry, lang: ["ko", "ja", "en"].includes(j.lang) ? j.lang : "en" }; }
    } catch (e) { console.error("classify", e); }
    return { inquiry: /문의|가격|견적|얼마|구매|주문|price|quote|how much|order/i.test(text), lang: guessLang(text) };
}

function guessLang(t: string): string {
    if (/[가-힣]/.test(t)) return "ko";
    if (/[ぁ-んァ-ヶ一-龯]/.test(t)) return "ja";
    return "en";
}

function jsonRes(data: any) {
    return new Response(JSON.stringify(data), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
