import { sb, initConfig, currentUser, cartData, PRODUCT_DB } from "./config.js?v=444";

// KRW → 현지 통화 표시 헬퍼
function fmtMoney(krw) {
    const cfg = window.SITE_CONFIG || {};
    const country = cfg.COUNTRY || 'KR';
    const rate = (cfg.CURRENCY_RATE && cfg.CURRENCY_RATE[country]) || 1;
    const converted = (krw || 0) * rate;
    if (country === 'JP') return '¥' + Math.floor(converted).toLocaleString();
    if (country === 'US') return '$' + (converted < 1 ? converted.toFixed(2) : Math.round(converted).toLocaleString());
    if (country === 'CN') return '¥' + Math.round(converted).toLocaleString();
    if (country === 'AR') return '$' + (converted < 1 ? converted.toFixed(2) : Math.round(converted).toLocaleString());
    if (country === 'ES' || country === 'DE' || country === 'FR') return '€' + converted.toFixed(2);
    if (country === 'KR') return converted.toLocaleString() + '원';
    return '$' + (converted < 1 ? converted.toFixed(2) : Math.round(converted).toLocaleString());
}

// [긴급 수정] 번역 사전 (한글 데이터)
const I18N_KO = {
    "mp_menu_dashboard": "대시보드",
    "mp_menu_designs": "내 디자인",
    "mp_menu_sales": "작품판매 (수익)",
    "mp_menu_orders": "주문 내역",
    "mp_menu_profit": "수익금 & 예치금",
    "btn_logout": "로그아웃",
    "mp_welcome_title": "반갑습니다!",
    "mp_welcome_desc": "혹시 설치시공이 필요하다면 주문내역에서 시공입찰에 참여한 가까운 파트너스에게 연락해보세요. 저렴하고 친절합니다.",
    "btn_back_to_editor": "에디터로 돌아가기",
    "mp_label_mileage": "보유 마일리지",
    "mp_label_ai_credit": "AI 이미지 생성권",
    "mp_label_total_spend": "총 구매금액",
    "mp_label_logo_count": "공유한 로고",
    "mp_label_active_orders": "진행중 주문",
    "mp_welcome_user": "{name}님, 환영합니다!",
    "msg_loading": "로딩 중...",
    "msg_no_designs": "저장된 디자인이 없습니다.",
    "confirm_load_design": "이 디자인을 에디터로 불러오시겠습니까?",
    "confirm_delete": "정말 삭제하시겠습니까?",
    "btn_edit": "편집",
    "btn_delete": "삭제",
    "btn_documents": "서류",
    "doc_quotation": "견적서",
    "doc_receipt": "영수증",
    "doc_order_sheet": "작업지시서",
    "doc_statement": "거래명세서",
    "doc_card_sales": "카드매출전표",
    "mp_manager": "담당매니저",
    "mp_delivery_date": "배송예정",
    "mp_payment_status": "결제내역",
    "msg_unassigned": "미배정",
    "btn_reorder": "다시담기",
    "btn_cancel": "취소",
    "btn_cancel_order": "주문취소",
    "btn_write_review": "후기 작성",
    "msg_review_completed": "후기 작성 완료",
    "msg_no_orders": "주문 내역이 없습니다.",
    "msg_no_product_info": "상품 정보 없음",
    "label_product": "상품",
    "label_more_items": "건",
    "confirm_cancel_order": "이 주문을 취소하시겠습니까?",
    "confirm_reorder": "이 상품들을 장바구니에 다시 담으시겠습니까?",
    "confirm_go_to_cart": "장바구니로 이동하시겠습니까?",
    "confirm_logout": "로그아웃 하시겠습니까?",
    "btn_close": "닫기",
    "msg_no_bids_yet": "아직 입찰이 없습니다.\n파트너가 검토 중입니다. 잠시만 기다려주세요.",
    "mp_sales_title": "🎨 마켓플레이스 판매 작품",
    "mp_sales_total": "누적 수익",
    "mp_total_products": "등록 작품",
    "mp_total_sold": "판매 건수",
    "mp_total_revenue": "누적 수익",
    "mp_sales_guide": '<i class="fa-solid fa-circle-info"></i> 마켓플레이스에 등록한 작품이 판매되면 <b>매출액의 10%</b>가 예치금으로 적립됩니다.<br>적립된 예치금은 <b>수익금 & 예치금</b> 메뉴에서 출금 신청할 수 있습니다.',
    "msg_no_sales": "등록된 판매 작품이 없습니다.",
    "msg_go_upload": "작품 등록하러 가기",
    "status_on_sale": "판매중",
    "status_pending": "심사중",
    "label_revenue": "수익",
    "label_pending": "정산대기",
    "label_sold": "판매",
    "unit_count": "건",
    "msg_no_records": "내역이 없습니다.",
    "msg_no_reviews": "등록된 후기가 없습니다.",
    "label_partner_reviews": "파트너 후기",
    "label_deposit": "입금",
    "label_payment": "결제",
    "label_withdrawal": "출금",
    "label_admin_adjust": "관리자 조정",
    "label_other": "기타",
    // 주문 상태 번역
    "status_접수대기": "접수대기",
    "status_입금대기": "입금대기",
    "status_접수됨": "접수됨",
    "status_제작준비": "제작준비",
    "status_제작중": "제작중",
    "status_배송중": "배송중",
    "status_배송완료": "배송완료",
    "status_구매확정": "구매확정",
    "status_완료됨": "완료됨",
    "status_취소됨": "취소됨",
    "status_임시작성": "임시작성"
};

// 주문 상태 번역 함수
function translateStatus(rawStatus) {
    return window.t('status_' + rawStatus, rawStatus);
}

// window.t 함수 초기화 (번역 로드 전 한국어 fallback)
if (typeof window.t !== 'function') {
    window.t = function(key, fallback) {
        return (window.translations && window.translations[key]) || I18N_KO[key] || fallback || key;
    };
}

// 다국어 번역 파일 로드
async function loadMyPageTranslations() {
    const cfg = window.SITE_CONFIG || {};
    const country = cfg.COUNTRY || 'KR';
    const langMap = { 'KR': 'kr', 'JP': 'ja', 'US': 'en', 'CN': 'zh', 'AR': 'ar', 'ES': 'es', 'DE': 'de', 'FR': 'fr' };
    const lang = langMap[country] || 'kr';
    if (lang === 'kr') return; // 한국어는 I18N_KO로 충분

    try {
        const jsonPath = `long/${lang}_123.json?t=${Date.now()}`;
        const res = await fetch(jsonPath);
        if (!res.ok) throw new Error(`${res.status}`);
        const data = await res.json();
        window.translations = data;
        // window.t를 번역 데이터 우선으로 갱신
        window.t = function(key, fallback) {
            return (window.translations && window.translations[key]) || fallback || key;
        };
    } catch(e) {
        console.warn('마이페이지 번역 로드 실패, 한국어 유지:', e);
    }
}

// [1] 초기화
document.addEventListener("DOMContentLoaded", async () => {
    // 1. 설정 로드
    await initConfig();

    // 2. 다국어 번역 로드 (JP/US인 경우 JSON 파일에서 로드)
    await loadMyPageTranslations();

    // 3. 번역 적용 (HTML의 data-i18n 태그들)
    applyTranslations();
    // 번역 완료 → 한글 깜빡임 방지 해제
    var _hideStyle = document.getElementById('i18nHideStyle');
    if (_hideStyle) _hideStyle.remove();

    if (!currentUser) {
        showToast(window.t('msg_login_required') || "Login is required.", 'info');
        location.href = 'index.html';
        return;
    }

    // 유저 이름 표시 (오류 방지를 위해 try-catch 추가)
    try {
        const userName = currentUser.user_metadata?.full_name || 'Customer';
        const displayTitle = document.getElementById('userNameDisplay');
        if(displayTitle) {
            // window.t가 안전하게 정의되었으므로 호출 가능
            const tpl = window.t('mp_welcome_user') || "Welcome, {name}!";
            displayTitle.innerText = tpl.replace('{name}', userName);
        }
    } catch(e) { console.warn("유저명 표시 오류", e); }
    
    // 대시보드 통계 및 지갑 로그 로드
    loadDashboardStats();
    loadWalletLogs();
    // 2026-12-05: 리셀러/가맹 카드매출 정산 카드
    try { loadFrPayout(); } catch (e) { console.warn('[frPayout]', e); }

    // 2026-05-31: 사용자 요청 — 마이페이지 진입 시 주문 내역을 기본 표시. 즉시 로드.
    loadOrders();

    // 2026-08-11: 체험단 승인 팝업 '글쓰러 가기'(mypage.html?tab=blog)로 진입 시 SNS 후기 작성 탭을 기본으로 열고 입력창으로 이동.
    try {
        var _mpTab = new URLSearchParams(location.search).get('tab');
        // 2026-12-11: 홈 혜택 모달 「내 적립금 보기」(mypage.html?tab=points) → 수익 탭의 보유 마일리지 카드로 이동
        if (_mpTab === 'points') {
            switchTab('profit');
            setTimeout(function(){
                var pe = document.getElementById('displayTotalMileage');
                if (pe) { try { pe.scrollIntoView({ behavior:'smooth', block:'center' }); } catch(_){ } }
            }, 500);
        }
        if (_mpTab === 'blog') {
            switchTab('blog');
            setTimeout(function(){
                var f = document.getElementById('blogLinkUrl');
                if (f) { try { f.scrollIntoView({ behavior:'smooth', block:'center' }); } catch(_){ } try { f.focus(); } catch(_){ } }
            }, 500);
        }
    } catch(e){}

    // 2026-05-31: 모바일↔데스크탑 폭 전환 시 주문목록 재렌더 (768px 경계).
    // 카드/테이블 분기가 window.innerWidth 1회만 평가되어, devtools responsive 모드
    // 전환 시 레이아웃이 안 바뀌는 문제 fix.
    let _mpLastIsMobile = window.innerWidth <= 768;
    window.addEventListener('resize', function () {
        const nowMobile = window.innerWidth <= 768;
        if (nowMobile !== _mpLastIsMobile) {
            _mpLastIsMobile = nowMobile;
            if (window.myOrdersData) loadOrders();
        }
    });
    
    // ★ [핵심] 전역 함수 연결 (이 코드가 실행되어야 버튼이 작동함)
    window.switchTab = switchTab;
    window.logout = logout;
    window.loadDesignToEditor = loadDesignToEditor;
    window.deleteDesign = deleteDesign;
    window.cancelOrder = cancelOrder;
    window.reOrder = reOrder;
    window.openWithdrawModal = openWithdrawModal;
    window.requestWithdrawal = requestWithdrawal;
});

// [번역 적용 함수]
function applyTranslations() {
    const dict = window.translations || {};
    const t = (k) => dict[k] || I18N_KO[k] || '';
    // data-i18n 속성
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const text = t(key);
        if (text) {
            // HTML 태그 포함 시 innerHTML, 아니면 innerText
            if (text.includes('<')) {
                el.innerHTML = text;
            } else {
                el.innerText = text;
            }
        }
    });
    // data-i18n-placeholder 속성
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        const text = t(key);
        if (text) el.placeholder = text;
    });

    // 국가별 통화 단위 설정
    const cfg = window.SITE_CONFIG || {};
    const country = cfg.COUNTRY || 'KR';
    const currUnit = { KR: '원', JP: '¥', US: '$', CN: '¥', AR: '$', ES: '€', DE: '€', FR: '€' }[country] || '$';
    const depositUnit = document.getElementById('depositCurrencyUnit');
    if (depositUnit) depositUnit.innerText = currUnit;
    const wdCurrLabel = document.getElementById('wdCurrencyLabel');
    if (wdCurrLabel) wdCurrLabel.innerText = currUnit;

    // 해외 사이트에서 주민등록번호 행 숨김 (JP/US는 Tax ID/マイナンバー로 변경됨)
    // KR 이외에서는 placeholder도 변경
    if (country !== 'KR') {
        const phoneInput = document.getElementById('wdPhone');
        if (phoneInput) phoneInput.placeholder = '';
    }
}

// [2] 탭 전환 기능
function switchTab(tabId) {
    const navItems = document.querySelectorAll('.mp-nav-item');
    navItems.forEach(el => el.classList.remove('active'));
    
    // 클릭된 탭 활성화 (이벤트 타겟이 아닌 ID로 찾기)
    // HTML onclick에서 호출하므로, 해당 함수를 가진 요소를 찾거나 수동 지정 필요
    // 여기서는 간단히 모든 nav 아이템 중 onclick 속성에 tabId가 포함된 것을 찾음
    for(let el of navItems) {
        if(el.getAttribute('onclick') && el.getAttribute('onclick').includes(tabId)) {
            el.classList.add('active');
            break;
        }
    }

    // 섹션 전환
    document.querySelectorAll('.mp-section').forEach(el => el.classList.remove('active'));
    const targetSection = document.getElementById('tab-' + tabId);
    if(targetSection) targetSection.classList.add('active');

    // 탭별 데이터 로드
    if (tabId === 'designs') loadMyDesigns();
    if (tabId === 'orders') loadOrders();
    if (tabId === 'sales') loadMySales();
    if (tabId === 'blog') loadBlogMonitorTab();
}

// ===== 블로그 체험단 탭 — 후기 링크 제출 + 내 링크 목록 =====
async function loadBlogMonitorTab() {
    const listEl = document.getElementById('blogLinkList');
    if (!listEl) return;
    // 게임풍 공개 랭킹 (점수 합산 순위) — 위 이벤트 안내와 중복되는 설명은 숨김(hideDesc)
    try { if (window.loadSnsRankingInto) window.loadSnsRankingInto('snsRankMypage', { hideDesc: true }); } catch(e) {}
    // 상태 배너 (잔액 + 다음 지급까지 후기 진행 + Threads)
    try {
        const { data: st } = await sb.rpc('blog_monitor_sync');
        renderBlogMonStatus(st || {});
    } catch(e) { /* ignore */ }
    listEl.innerHTML = '<div style="padding:20px; color:#94a3b8; text-align:center;">' + window.t('mp_loading', '불러오는 중...') + '</div>';
    try {
        const { data } = await sb.rpc('blog_my_links');
        renderBlogLinkList(Array.isArray(data) ? data : []);
    } catch(e) {
        console.error('[blog links]', e);
        listEl.innerHTML = '<div style="padding:20px; color:#dc2626; text-align:center;">' + (e.message || e) + '</div>';
    }
}

function renderBlogMonStatus(st) {
    const box = document.getElementById('blogMonStatus');
    if (!box) return;
    if (!st || !st.is_monitor) { box.innerHTML = ''; return; }
    const bal = fmtMoney(st.balance || 0);
    const posts = st.posts_since_grant || 0;
    const needed = st.posts_needed || 2;
    const threads = st.is_threads
        ? '<span style="background:#111; color:#fff; border-radius:6px; padding:2px 8px; font-size:11px; margin-left:8px;">Threads 2배</span>'
        : '';
    const done = posts >= needed;
    const progressTxt = done
        ? window.t('mp_blog_posts_ok', '다음 회차 지급 조건 충족 (후기 {n}개)').replace('{n}', posts)
        : window.t('mp_blog_posts_need', '다음 쿠폰까지 후기 {have}/{need}개').replace('{have}', posts).replace('{need}', needed);
    box.innerHTML =
        '<div style="display:flex; flex-wrap:wrap; gap:14px; align-items:center; background:#fff; border:1px solid #e9d5ff; border-radius:12px; padding:16px 18px;">'
      + '<div style="flex:1; min-width:160px;">'
      +   '<div style="font-size:12px; color:#94a3b8;">' + window.t('mp_blog_balance', '현재 쿠폰 잔액') + threads + '</div>'
      +   '<div style="font-size:24px; color:#a855f7; margin-top:2px;">' + bal + '</div>'
      + '</div>'
      + '<div style="flex:1.4; min-width:200px;">'
      +   '<div style="font-size:12px; color:' + (done ? '#16a34a' : '#f59e0b') + '; margin-bottom:6px;">' + progressTxt + '</div>'
      +   '<div style="height:8px; background:#f1f5f9; border-radius:980px; overflow:hidden;"><div style="height:100%; width:' + Math.min(100, (posts/needed)*100) + '%; background:' + (done ? '#16a34a' : '#a855f7') + ';"></div></div>'
      + '</div>'
      + '</div>';
}

function renderBlogLinkList(links) {
    const listEl = document.getElementById('blogLinkList');
    if (!listEl) return;
    if (!links.length) {
        listEl.innerHTML = '<div style="padding:20px; color:#94a3b8; text-align:center;">' + window.t('mp_blog_no_links', '아직 제출한 링크가 없습니다.') + '</div>';
        return;
    }
    listEl.innerHTML = links.map(function(l){
        const dt = l.created_at ? new Date(l.created_at).toLocaleDateString() : '';
        // 2026-08-11: 회원 화면에서 '확인됨/확인 대기' 상태 라벨 제거 (사장님 요청).
        const safeUrl = String(l.url || '').replace(/"/g, '%22');
        const safeMemo = l.memo ? String(l.memo).replace(/[<>&]/g, function(c){return {'<':'&lt;','>':'&gt;','&':'&amp;'}[c];}) : '';
        return '<div style="display:flex; align-items:center; gap:10px; padding:12px 14px; border:1px solid #e2e8f0; border-radius:10px; margin-bottom:8px;">'
             + '<div style="flex:1; min-width:0;">'
             +   '<a href="' + safeUrl + '" target="_blank" rel="noopener" style="color:#7c3aed; word-break:break-all; font-size:13px;">' + safeUrl + '</a>'
             +   (safeMemo ? '<div style="color:#64748b; font-size:12px; margin-top:3px;">' + safeMemo + '</div>' : '')
             +   '<div style="color:#94a3b8; font-size:11px; margin-top:3px;">' + dt + '</div>'
             + '</div>'
             + '</div>';
    }).join('');
}

async function submitBlogLink() {
    const urlEl = document.getElementById('blogLinkUrl');
    const memoEl = document.getElementById('blogLinkMemo');
    const btn = document.getElementById('blogLinkSubmitBtn');
    const url = (urlEl && urlEl.value || '').trim();
    if (!url) { if (window.showToast) showToast(window.t('mp_blog_url_required', '블로그 링크를 입력해 주세요.'), 'warn'); return; }
    if (!/^https?:\/\//i.test(url)) { if (window.showToast) showToast(window.t('mp_blog_url_invalid', 'http(s):// 로 시작하는 올바른 링크를 입력해 주세요.'), 'warn'); return; }
    if (btn) { btn.disabled = true; btn.textContent = window.t('mp_blog_submitting', '제출 중...'); }
    try {
        const { data, error } = await sb.rpc('blog_link_add', { _url: url, _memo: (memoEl && memoEl.value || '').trim() || null });
        if (error) throw error;
        if (!data || !data.ok) throw new Error(data && data.error === 'not_monitor' ? window.t('mp_blog_not_monitor', '체험단 회원만 제출할 수 있습니다.') : (data && data.error) || 'error');
        if (urlEl) urlEl.value = '';
        if (memoEl) memoEl.value = '';
        renderBlogLinkList(Array.isArray(data.links) ? data.links : []);
        if (window.showToast) showToast(window.t('mp_blog_submitted', '링크가 제출되었습니다. 감사합니다!'), 'success');
    } catch(e) {
        console.error('[blog link add]', e);
        if (window.showToast) showToast((e.message || e), 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = window.t('mp_blog_submit', '링크 제출'); }
    }
}
window.submitBlogLink = submitBlogLink;
window.loadBlogMonitorTab = loadBlogMonitorTab;

// [3] 등급 자동 승급 체크
async function checkAndUpgradeTier(userId, currentRole) {
    if (currentRole === 'admin' || currentRole === 'franchise') return;

    try {
        const { data: profile } = await sb.from('profiles')
            .select('total_spend, logo_count')
            .eq('id', userId)
            .single();

        const totalSpend = profile?.total_spend || 0;
        const logoCount = profile?.logo_count || 0;

        let newRole = 'customer';

        if (logoCount >= 100 || totalSpend >= 10000000) {
            newRole = 'platinum';
        } else if (logoCount >= 10 || totalSpend >= 5000000) {
            newRole = 'gold';
        }

        const levels = { 'customer': 0, 'gold': 1, 'platinum': 2 };
        if (newRole !== currentRole && levels[newRole] > levels[currentRole]) {
            await sb.from('profiles').update({ role: newRole }).eq('id', userId);
            
            const rate = newRole === 'platinum' ? '5%' : '3%';
            showToast(window.t('msg_tier_upgraded', `Congratulations! Upgraded to '${newRole.toUpperCase()}'.\n(${rate} discount applied)`), 'success');
            location.reload(); 
        }
    } catch (e) {
        console.error("등급 체크 오류:", e);
    }
}

// [4] 대시보드 통계 로드 (패널티 경고창 기능 강화)
async function loadDashboardStats() {
    try {
        // ★ [수정] contributor_tier와 penalty_reason을 명시적으로 조회
        // 2026-06-01: event_coupon 컬럼 분리 — legacy mileage 와 별도 표시
        let profile;
        try {
            const res = await sb.from('profiles')
                .select('mileage, role, total_spend, logo_count, deposit, contributor_tier, penalty_reason, event_coupon, ai_credit, blog_coupon')
                .eq('id', currentUser.id)
                .single();
            if (res.error) throw res.error;
            profile = res.data;
        } catch (e) {
            // event_coupon 컬럼 미적용 환경 — 옛 스키마 fallback
            console.warn('[mypage] event_coupon column missing, falling back', e);
            const res2 = await sb.from('profiles')
                .select('mileage, role, total_spend, logo_count, deposit, contributor_tier, penalty_reason')
                .eq('id', currentUser.id)
                .single();
            if (res2.error) throw res2.error;
            profile = res2.data;
            profile.event_coupon = 0;
            profile.blog_coupon = 0;
        }

        // ★ [핵심] 패널티 등급 확인 및 알림 표시 로직
        const tier = profile.contributor_tier || 'regular';
        const warningBox = document.getElementById('penaltyWarningBox');
        
        if (tier === 'penalty') {
            const reason = profile.penalty_reason || window.t('msg_default_penalty_reason', 'Policy violation / Copyright issue');
            
            // 경고 박스가 없으면 생성해서 삽입
            if (!warningBox) {
                const alertHtml = `
                    <div id="penaltyWarningBox" style="background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; padding:15px; border-radius:12px; margin-bottom:20px; display:flex; align-items:start; gap:10px;">
                        <i class="fa-solid fa-triangle-exclamation" style="font-size:20px; margin-top:2px;"></i>
                        <div>
                            <strong style="display:block; font-size:15px; margin-bottom:4px;">${window.t('msg_penalty_notice_title', 'Account Penalty Notice')}</strong>
                            <div style="font-size:13px;">${window.t('msg_penalty_notice_body', 'Your account has been placed under <b>penalty status</b>.<br>During this period, sales revenue is limited to <b>50P per registration</b>.')}</div>
                            <div style="margin-top:8px; font-size:12px; background:white; padding:6px 10px; border-radius:6px; border:1px solid #fca5a5; display:inline-block;">
                                <b>${window.t('label_reason', 'Reason')}:</b> ${reason}
                            </div>
                        </div>
                    </div>`;
                const dashboardTab = document.getElementById('tab-dashboard');
                // 대시보드 맨 위에 삽입
                if(dashboardTab) dashboardTab.insertAdjacentHTML('afterbegin', alertHtml);
            }
        } else {
            // 패널티가 풀렸으면 경고 박스 제거
            if (warningBox) warningBox.remove();
        }

        // 기존 통계 데이터 바인딩
        // 2026-06-01: 이벤트 쿠폰 표시 (event_coupon 컬럼)
        const elEventCoupon = document.getElementById('eventCouponDisplay');
        if(elEventCoupon) elEventCoupon.innerText = fmtMoney(profile.event_coupon || 0).replace(/[원¥$]/g, '').trim() + ' P';

        const elMileage = document.getElementById('mileageDisplay');
        if(elMileage) elMileage.innerText = fmtMoney(profile.mileage || 0).replace(/[원¥$]/g, '').trim() + ' P';

        // 2026-07-28: AI 이미지 생성권 (신규 회원 기본 3장 — 컬럼 null 이면 3으로 표시)
        const elAiCredit = document.getElementById('aiCreditDisplay');
        if(elAiCredit) elAiCredit.innerText = (profile.ai_credit == null ? 3 : profile.ai_credit);

        const elSpend = document.getElementById('totalSpendDisplay');
        if(elSpend) elSpend.innerText = fmtMoney(profile.total_spend || 0);

        const elLogo = document.getElementById('logoCountDisplay');
        if(elLogo) elLogo.innerText = (profile.logo_count || 0);

        const elTotalDeposit = document.getElementById('displayTotalDeposit');
        if(elTotalDeposit) elTotalDeposit.innerText = fmtMoney(profile.deposit || 0).replace(/[원¥$]/g, '').trim();

        const elTotalMileage = document.getElementById('displayTotalMileage');
        if(elTotalMileage) elTotalMileage.innerText = fmtMoney(profile.mileage || 0).replace(/[원¥$]/g, '').trim();

        // 블로그 체험단 무료쿠폰 — 활성 체험단이면 카드/탭 노출 + 이번 회차 자동지급(서버)
        try {
            const _bcRes = await sb.rpc('blog_monitor_sync');
            const _bc = _bcRes && _bcRes.data;
            const _isMon = !!(_bc && _bc.is_monitor);
            const _bcCard = document.getElementById('blogCouponCard');
            const _bcNav  = document.getElementById('navBlogMonitor');
            window._isBlogMonitor = _isMon;
            // 2026-08-10: 블로그 체험단 쿠폰은 '포인트'(mileage)로 통합됨 → 대시보드 별도카드 숨김. 후기 링크 탭은 유지.
            if (_bcCard) _bcCard.style.display = 'none';
            if (_isMon) {
                if (_bcNav)  _bcNav.style.display = '';
            } else {
                if (_bcNav)  _bcNav.style.display = 'none';
            }
        } catch(_be) { console.warn('[blog monitor sync]', _be); }

        // 구독 정보 표시
        try {
            const { data: subData } = await sb.from('subscriptions')
                .select('status, plan_type, current_period_end')
                .eq('user_id', currentUser.id)
                .eq('status', 'active')
                .maybeSingle();

            const subCard = document.getElementById('subscriptionInfoCard');
            if (subData && subCard) {
                subCard.style.display = 'block';
                const endDate = new Date(subData.current_period_end);
                const now = new Date();
                const diffMs = endDate - now;
                const diffDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

                const elDays = document.getElementById('subRemainingDays');
                if (elDays) elDays.textContent = diffDays + (window.t('mp_sub_days') || '일');

                const elExpires = document.getElementById('subExpiresDate');
                if (elExpires) elExpires.textContent = endDate.toLocaleDateString();

                const badge = document.getElementById('subPlanBadge');
                if (badge) badge.textContent = subData.plan_type === 'signup_promo' ? 'FREE' : 'PRO';
            } else if (profile.role === 'subscriber' && subCard) {
                // subscriptions 테이블 없어도 role로 표시
                subCard.style.display = 'block';
                const elDays = document.getElementById('subRemainingDays');
                if (elDays) elDays.textContent = window.t('mp_sub_active') || '활성';
            }
        } catch(se) { console.warn('구독 정보 로드:', se); }

        // 등급 승급 체크
        await checkAndUpgradeTier(currentUser.id, profile.role);

        // 진행중 주문 건수 조회
        const { count: orderCount } = await sb.from('orders')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', currentUser.id)
            .neq('status', '완료됨')
            .neq('status', '취소됨')
            .neq('status', '배송완료');

        const elOrder = document.getElementById('activeOrderCount');
        if(elOrder) elOrder.innerText = (orderCount || 0);

        const recentLogArea = document.getElementById('recentLogs');
        if(recentLogArea) {
             recentLogArea.innerHTML = `<li>${window.t('msg_no_recent_revenue', 'No revenue in the last 30 days.')}</li>`;
        }

    } catch(e) {
        console.warn("대시보드 로드 실패:", e);
    }
}

// [5] 디자인 목록 로드
async function loadMyDesigns() {
    const grid = document.getElementById('designGrid');
    if(!grid) return;
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:30px;">${window.t('msg_loading')}</div>`;
    
    const { data, error } = await sb.from('user_designs')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

    grid.innerHTML = '';
    if (!data || data.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px; color:#999;">${window.t('msg_no_designs')}</div>`;
        return;
    }

    data.forEach(d => {
        const div = document.createElement('div');
        div.className = 'mp-design-card';
        div.innerHTML = `
            <img src="${d.thumb_url}" class="mp-design-thumb" onclick="loadDesignToEditor(${d.id})">
            <div class="mp-design-body">
                <div class="mp-design-title">${d.title}</div>
                <div style="font-size:11px; color:#888;">${new Date(d.created_at).toLocaleDateString()}</div>
                <div style="display:flex; gap:5px; margin-top:5px;">
                    <button class="btn-round primary" onclick="loadDesignToEditor(${d.id})" style="flex:1; font-size:12px; height:30px; justify-content:center;">${window.t('btn_edit')}</button>
                    <button class="btn-round" onclick="deleteDesign(${d.id})" style="width:30px; height:30px; color:red; border-color:#fee2e2; justify-content:center;"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>`;
        grid.appendChild(div);
    });
}

function loadDesignToEditor(id) {
    if(!confirm(window.t('confirm_load_design'))) return;
    try { localStorage.setItem('load_design_id', id); } catch(e) {}
    location.href = 'index.html'; 
}

async function deleteDesign(id) {
    if (!confirm(window.t('confirm_delete'))) return;
    await sb.from('user_designs').delete().eq('id', id);
    loadMyDesigns();
}

// [6] 주문 목록 로드
async function loadOrders() {
    const tbody = document.getElementById('orderListBody');
    if(!tbody) return;

    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:30px;">${window.t('msg_loading', 'Loading...')}</td></tr>`;

    // v708: user_id 매칭 + 이메일 기반 폴백 — 옛 주문(특히 JP) 이 user_id 미연결되어 보이지 않던 문제 fix.
    //   1) user_id 정확히 매칭되는 주문 (primary)
    //   2) user_id IS NULL 인데 admin_note 에 이메일 일치 (orphan orders)
    //   이메일은 admin_note 의 '\n이메일: <email>\n' 형식으로 저장됨 (simple_order.js v604+ 흐름)
    const _selCols = 'id, status, total_amount, items, created_at, payment_status, payment_method, toss_payment_key, discount_amount, manager_name, phone, address, request_note, delivery_target_date, delivery_time, staff_manager_id, staff_driver_id, admin_note, site_code, files, has_partner_items, selected_customer_phone, user_id';
    let orders = [];
    try {
        const { data: primaryOrders } = await sb.from('orders')
            .select(_selCols)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false })
            .limit(100);
        orders = primaryOrders || [];
    } catch(e) { console.warn('[mypage] primary orders fetch fail:', e); }

    // 이메일 폴백: user_id NULL + admin_note 이메일 일치
    const _userEmail = (currentUser && currentUser.email || '').trim().toLowerCase();
    if (_userEmail) {
        try {
            const { data: orphanOrders } = await sb.from('orders')
                .select(_selCols)
                .is('user_id', null)
                .ilike('admin_note', '%이메일: ' + _userEmail + '%')
                .order('created_at', { ascending: false })
                .limit(50);
            const _existingIds = new Set(orders.map(o => o.id));
            (orphanOrders || []).forEach(o => { if (!_existingIds.has(o.id)) orders.push(o); });
            // 주문일 기준 재정렬
            orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        } catch(e) { console.warn('[mypage] email-fallback orders fetch fail:', e); }
    }
    console.log('[mypage] loaded orders:', orders.length, '(by user_id + email fallback)');

    // 2026-05-26: 매니저 전화(_managers) + admin_staff 이름 매핑 로드 (best-effort)
    var _mgrPhoneMap = {}, _staffMap = {};
    try {
        const { data: _mgrs } = await sb.from('chatbot_knowledge').select('question,answer').eq('category', '_managers');
        (_mgrs || []).forEach(function(m){ var ph=''; try{ ph=(JSON.parse(m.answer||'{}').phone||'').toString(); }catch(e){} if(ph) _mgrPhoneMap[(m.question||'').trim()] = ph; });
    } catch(e) {}
    try {
        const { data: _stf } = await sb.from('admin_staff').select('id,name');
        (_stf || []).forEach(function(s){ _staffMap[s.id] = s.name; });
    } catch(e) {}
    function _mgrPhone(nm){
        if(!nm) return '';
        if(nm.indexOf('본사')>=0) return '031-366-1984';
        for(var k in _mgrPhoneMap){ var kn=k.replace(/\s*매니저/,''); if(k.indexOf(nm)>=0 || nm.indexOf(kn)>=0) return _mgrPhoneMap[k]; }
        return '';
    }
    var _DTIME = { am:'오전', pm:'오후', night:'야간', any:'시간무관' };
    function _orderDelivery(o){
        var d=o.delivery_target_date||'', t=o.delivery_time||'';
        if(!d){
            try{ var its=(typeof o.items==='string')?JSON.parse(o.items):o.items;
                if(Array.isArray(its)){ for(var i=0;i<its.length;i++){ var sh=its[i]&&its[i].shipping; if(sh&&sh.delivery_date){ d=sh.delivery_date; if(!t) t=sh.delivery_time||''; break; } } }
            }catch(e){}
        }
        var tl = (_DTIME[t]!==undefined)?_DTIME[t]:t;
        return (d||'') + (tl?(' '+tl):'');
    }
    function _orderStep(o){
        var s=o.status||'', note=o.admin_note||'';
        if(s==='배송완료'||s==='완료됨'||s==='구매확정') return 4;
        if(/\[CHK:delivered=1\]|\[CHK:installed=1\]/.test(note) || s==='배송중') return 3;
        if(/\[CHK:loaded=1\]/.test(note)) return 2;
        if(s==='제작중'||s==='파일처리중'||s==='제작준비') return 1;
        return 0;
    }
    function _orderDetailBlock(o){
        if(o.status==='취소됨'||o.status==='취소요청'||o.status==='임시작성') return '';
        var STEPS=[window.t('od_s1','주문 접수'),window.t('od_s2','제작 중'),window.t('od_s3','배송 준비'),window.t('od_s4','배송 중'),window.t('od_s5','배송 완료')];
        var step=_orderStep(o);
        var bar='';
        STEPS.forEach(function(lbl,i){
            if(i>0) bar+='<div style="flex:0 0 12px;height:2px;background:'+(i<=step?'#6366f1':'#e2e8f0')+';margin-top:9px;"></div>';
            var done=i<=step, cur=i===step;
            bar+='<div style="flex:1; text-align:center; min-width:0;">'
               +'<div style="width:20px;height:20px;border-radius:50%;margin:0 auto 4px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;'
               +(done?'background:#6366f1;color:#fff;':'background:#e2e8f0;color:#94a3b8;')+(cur?'box-shadow:0 0 0 3px rgba(99,102,241,0.2);':'')+'">'+(done?'✓':(i+1))+'</div>'
               +'<div style="font-size:10px; line-height:1.2; '+(cur?'color:#4f46e5;font-weight:800;':'color:#94a3b8;')+'">'+lbl+'</div></div>';
        });
        // 담당 매니저 = 관리자 지정(staff_manager_id) → admin_staff 이름 (manager_name 은 고객명이라 사용 안 함)
        var mgr = (o.staff_manager_id && _staffMap[o.staff_manager_id]) ? _staffMap[o.staff_manager_id] : '';
        var mp = _mgrPhone(mgr);
        var deliv = _orderDelivery(o);
        var chip = 'display:inline-flex; align-items:center; gap:7px; padding:10px 15px; border-radius:10px; font-size:13px; text-decoration:none; border:1px solid #e2e8f0; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,0.06);';
        var lab = 'color:#94a3b8; font-weight:600; font-size:11.5px;';
        var val = 'color:#1e293b; font-weight:800;';
        var valLink = 'color:#4f46e5; font-weight:800;';
        var btns='';
        btns += (mp
            ? '<a href="tel:'+mp.replace(/-/g,'')+'" style="'+chip+'"><span style="'+lab+'">'+window.t('od_manager','담당 매니저')+'</span><span style="'+valLink+'">'+(mgr?mgr+' · ':'')+mp+'</span></a>'
            : '<div style="'+chip+'"><span style="'+lab+'">'+window.t('od_manager','담당 매니저')+'</span><span style="'+val+'">'+(mgr||window.t('od_assigning','배정 중'))+'</span></div>');
        btns += '<div style="'+chip+'"><span style="'+lab+'">'+window.t('od_delivery','배송 예정일')+'</span><span style="'+val+'">'+(deliv||window.t('od_sched_tbd','일정 협의 중'))+'</span></div>';
        btns += '<a href="tel:0313661984" style="'+chip+'"><span style="'+lab+'">'+window.t('od_hq','본사')+'</span><span style="'+valLink+'">031-366-1984</span></a>';
        // 결제 상태 (본사 옆)
        var _pm=(o.payment_method||'').toLowerCase(), _ps=o.payment_status||'';
        var _isCard=_pm.indexOf('카드')>=0||_pm.indexOf('card')>=0||_pm.indexOf('stripe')>=0;
        var _isBank=_pm.indexOf('무통장')>=0||_pm.indexOf('계좌')>=0||_pm.indexOf('bank')>=0;
        var _paid=(_ps==='결제완료'||_ps==='입금완료'||_ps==='승인완료'||_ps==='구매확정');
        if(_isCard){
            btns += '<div style="'+chip+'"><span style="'+lab+'">'+window.t('od_pay','결제')+'</span><span style="color:#16a34a;font-weight:800;">'+window.t('od_pay_card','카드결제 완료')+'</span></div>';
        } else if(_isBank){
            if(_paid) btns += '<div style="'+chip+'"><span style="'+lab+'">'+window.t('od_pay','결제')+'</span><span style="color:#16a34a;font-weight:800;">'+window.t('od_pay_bank_done','입금완료')+'</span></div>';
            else btns += '<div style="'+chip+' flex-direction:column; align-items:flex-start; gap:3px;"><span style="color:#dc2626;font-weight:800;">'+window.t('od_pay_unpaid','입금 전 (미입금)')+'</span><span style="font-size:11.5px; color:#475569; font-weight:700;">국민은행 647701-04-277763</span></div>';
        } else if(_ps){
            btns += '<div style="'+chip+'"><span style="'+lab+'">'+window.t('od_pay','결제')+'</span><span style="'+val+'">'+_ps+'</span></div>';
        }
        return '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 16px; margin-top:8px;">'
             +'<div style="display:flex; align-items:flex-start; margin-bottom:14px;">'+bar+'</div>'
             +'<div style="display:flex; flex-wrap:wrap; gap:8px;">'+btns+'</div></div>';
    }

    tbody.innerHTML = '';

    if (!orders || orders.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:50px; color:#999;">${window.t('msg_no_orders', 'No order history.')}</td></tr>`;
        return;
    }

    window.myOrdersData = orders;

    orders.forEach(o => {
        let items = [];
        try { items = (typeof o.items === 'string') ? JSON.parse(o.items) : o.items; } catch(e) {}
        
        let summary = window.t('msg_no_product_info', "No product info");
        if (Array.isArray(items) && items.length > 0) {
            summary = items[0].productName || items[0].product?.name || window.t('label_product', "Product");
            if (items.length > 1) summary += ` + ${items.length - 1} ${window.t('label_more_items', 'more')}`;
        }

        let badgeClass = 'status-wait';
        if(['완료됨','배송완료','구매확정'].includes(o.status)) badgeClass = 'status-done';
        if(o.status === '취소됨') badgeClass = 'status-cancel';
        if(o.status === '취소요청') badgeClass = 'status-cancel';

        // 환불/취소 상태 표시
        let refundLabel = '';
        if (o.status === '취소요청') {
            refundLabel = `<div style="font-size:10px; color:#d97706; font-weight:bold;">(${window.t('label_cancel_pending', '취소 심사중')})</div>`;
        } else if (o.status === '취소됨' && o.payment_status === '환불완료') {
            refundLabel = `<div style="font-size:10px; color:#15803d; font-weight:bold;">(${window.t('label_refund_done', '환불완료')})</div>`;
        } else if (o.status === '취소됨' && o.payment_status === '환불대기') {
            refundLabel = `<div style="font-size:10px; color:#d97706; font-weight:bold;">(${window.t('label_refund_pending', '환불 심사중')})</div>`;
        } else if (o.status === '취소됨' && o.payment_status === '본사승인') {
            refundLabel = `<div style="font-size:10px; color:#2563eb; font-weight:bold;">(${window.t('label_refund_processing', '환불 처리중')})</div>`;
        } else if (o.status === '취소됨' && o.payment_status === '환불실패') {
            refundLabel = `<div style="font-size:10px; color:#dc2626; font-weight:bold;">(${window.t('label_refund_failed', '환불 처리 지연')})</div>`;
        } else if (o.status === '취소됨' && o.payment_status === '주문취소') {
            refundLabel = `<div style="font-size:10px; color:#6b7280; font-weight:bold;">(${window.t('label_order_cancelled', '주문취소')})</div>`;
        }

        // 고객 취소/환불 가능 범위: 미결제는 즉시취소, 결제완료~제작준비는 환불요청
        const preProductionStatuses = ['접수대기','입금대기','접수됨','파일처리중','제작준비'];
        const canCancel = preProductionStatuses.includes(o.status) && !['취소요청','취소됨'].includes(o.status);
        const isDraft = o.status === '임시작성';   // 2026-10-07(#57): 임시작성은 고객이 삭제 가능(포인트/쿠폰 복구)
        const safeId = String(o.id); 
        const displayId = safeId.length > 8 ? safeId.substring(0,8) + '...' : safeId;

        // [수정됨] 상태별 버튼 분기 처리
        let actionBtn = '';

        if (o.status === '배송완료') {
            actionBtn = `<button onclick="window.openPartnerReviewModal('${o.id}')" class="btn-round" style="margin-top:5px; background:#f59e0b; color:white; border:none; padding:4px 10px; font-size:11px; width:100%;">${window.t('btn_write_review', 'Write Partner Review')}</button>`;
        }
        else if (o.status === '구매확정') {
            actionBtn = `<span style="font-size:11px; color:#16a34a; font-weight:bold;">${window.t('msg_review_completed', 'Review Completed')}</span>`;
        }

        // 상태 번역
        const translatedStatus = translateStatus(o.status);

        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            // 2026-05-31: 사용자 요청 — 모바일 3줄 카드 레이아웃.
            // Line 1: 주문일 + 상품명
            // Line 2: 결제금액 + 서류 버튼
            // Line 3: 담당매니저 / 배송예정일 / 결제내역
            const _odate = new Date(o.created_at);
            const _dateStr = `${_odate.getFullYear()}. ${_odate.getMonth()+1}. ${_odate.getDate()}.`;
            // 2026-05-31: o.manager_name 은 주문자 이름이 들어가는 경우가 있어 신뢰 불가.
            // 진짜 담당매니저는 admin_staff (강은미/조지숙/박성희/최연두) — staff_manager_id 만 사용.
            // 미배정이면 기본 "본사" 로 표시 (사용자 요청).
            const _managerName = (_staffMap[o.staff_manager_id] || '본사').toString();
            const _delivStr = o.delivery_target_date
                ? (function () { const d = new Date(o.delivery_target_date); return `${d.getMonth()+1}/${d.getDate()}`; })()
                : '-';
            const _payLabel = (o.payment_status || translatedStatus || '-');
            tbody.innerHTML += `
            <tr><td colspan="5">
                <div class="mp-mob-card">
                    <!-- Line 1: 주문일 + 상품명 -->
                    <div style="display:flex; gap:10px; align-items:baseline; margin-bottom:12px; padding-bottom:12px; border-bottom:1px dashed #e2e8f0;">
                        <span style="font-size:11px; color:#94a3b8; white-space:nowrap; font-weight:500; letter-spacing:0.01em;">${_dateStr}</span>
                        <span style="font-size:14.5px; font-weight:700; color:#0f172a; flex:1; line-height:1.35; word-break:keep-all; letter-spacing:-0.01em;">${summary}</span>
                    </div>
                    <!-- Line 2: 결제금액 + 서류 버튼 -->
                    <div style="display:flex; gap:10px; align-items:center; justify-content:space-between; margin-bottom:14px;">
                        <span style="font-size:18px; font-weight:800; color:#0f172a; letter-spacing:-0.015em;">${fmtMoney(o.total_amount || 0)}</span>
                        <div style="position:relative;">
                            <button onclick="toggleDocDropdown(event, '${o.id}')" style="height:34px; padding:0 16px; background:#1e3a8a; color:#fff; border:1px solid #1e3a8a; border-radius:8px; font-size:12.5px; font-weight:700; cursor:pointer; white-space:nowrap; transition: all .15s;">${window.t('btn_documents', 'Documents')} ▾</button>
                            <div id="docDrop-${o.id}" class="doc-dropdown" style="display:none; position:absolute; top:100%; right:0; margin-top:4px; background:white; border:1px solid #e2e8f0; border-radius:10px; box-shadow:0 8px 24px -4px rgba(15,23,42,0.12); z-index:100; overflow:hidden; min-width:150px;">
                                <div onclick="downloadOrderDoc('${o.id}','quotation')" style="padding:10px 14px; font-size:12.5px; cursor:pointer; border-bottom:1px solid #f1f5f9;">${window.t('doc_quotation', 'Quotation')}</div>
                                <div onclick="downloadOrderDoc('${o.id}','receipt')" style="padding:10px 14px; font-size:12.5px; cursor:pointer; border-bottom:1px solid #f1f5f9;">${window.t('doc_receipt', 'Receipt')}</div>
                                <div onclick="downloadOrderDoc('${o.id}','order_sheet')" style="padding:10px 14px; font-size:12.5px; cursor:pointer; border-bottom:1px solid #f1f5f9;">${window.t('doc_order_sheet', 'Work Order')}</div>
                                <div onclick="downloadOrderDoc('${o.id}','statement')" style="padding:10px 14px; font-size:12.5px; cursor:pointer; ${(typeof window._hasCardReceipt === 'function' && window._hasCardReceipt(o)) ? 'border-bottom:1px solid #f1f5f9;' : ''}">${window.t('doc_statement', 'Invoice')}</div>
                                ${(typeof window._hasCardReceipt === 'function' && window._hasCardReceipt(o)) ? `<div onclick="openCardReceipt('${o.id}')" style="padding:10px 14px; font-size:12.5px; cursor:pointer;">${window.t('doc_card_sales', 'Card Receipt')}</div>` : ''}
                            </div>
                        </div>
                    </div>
                    ${(Array.isArray(items) && items.length>0 && items[0] && items[0].product && items[0].product.code) ? `
                    <!-- 다시담기 / 수정 — 모바일 -->
                    <div style="display:flex; gap:6px; margin-bottom:10px;">
                        <button onclick="reOrder('${o.id}')" style="flex:1; height:32px; font-size:12px; font-weight:700; background:#eef2ff; color:#4f46e5; border:1px solid #c7d2fe; border-radius:7px; cursor:pointer;">${window.t('btn_reorder','Reorder')}</button>
                        <button onclick="pickOrderItemToEdit('${o.id}')" style="flex:1; height:32px; font-size:12px; font-weight:700; background:#fef3c7; color:#b45309; border:1px solid #fde68a; border-radius:7px; cursor:pointer;">✎ ${window.t('btn_edit_item','수정')}</button>
                    </div>` : ''}
                    ${isDraft ? `<button onclick="deleteDraftOrder('${o.id}')" style="width:100%; height:32px; font-size:12px; font-weight:700; background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:7px; cursor:pointer; margin-bottom:10px;">${window.t('btn_delete_draft','삭제')}</button>` : ''}
                    <!-- Line 3: 담당매니저 · 배송예정일 · 결제내역 (배경 옅은 슬레이트, 3등분) -->
                    <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:0; background:#f8fafc; border-radius:10px; padding:10px 4px;">
                        <div style="text-align:center; padding:0 4px; border-right:1px solid #e2e8f0;">
                            <div style="font-size:9.5px; color:#94a3b8; margin-bottom:3px; letter-spacing:0.04em; font-weight:600; text-transform:uppercase;">${window.t('mp_manager','담당매니저')}</div>
                            <div style="font-size:12px; font-weight:700; color:#334155; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${_managerName}</div>
                        </div>
                        <div style="text-align:center; padding:0 4px; border-right:1px solid #e2e8f0;">
                            <div style="font-size:9.5px; color:#94a3b8; margin-bottom:3px; letter-spacing:0.04em; font-weight:600; text-transform:uppercase;">${window.t('mp_delivery_date','배송예정')}</div>
                            <div style="font-size:12px; font-weight:700; color:#334155; white-space:nowrap;">${_delivStr}</div>
                        </div>
                        <div style="text-align:center; padding:0 4px;">
                            <div style="font-size:9.5px; color:#94a3b8; margin-bottom:3px; letter-spacing:0.04em; font-weight:600; text-transform:uppercase;">${window.t('mp_payment_status','결제내역')}</div>
                            <span class="status-badge ${badgeClass}" style="padding:2px 8px; font-size:10.5px; font-weight:700; border-radius:5px;">${_payLabel}</span>
                        </div>
                    </div>
                </div>
            </td></tr>`;
        } else {
            // 데스크탑: 기존 테이블 레이아웃
            tbody.innerHTML += `
            <tr>
                <td style="white-space:nowrap;">
                    ${new Date(o.created_at).toLocaleDateString()}<br>
                    <small style="color:#888;">#${o.id}</small>
                </td>
                <td><div style="font-weight:bold;">${summary}</div></td>
                <td style="font-weight:bold; white-space:nowrap;">${fmtMoney(o.total_amount || 0)}</td>
                <td>
                    <span class="status-badge ${badgeClass}">${translatedStatus}</span>
                    ${refundLabel}
                    ${actionBtn}
                </td>
                <td style="min-width:132px;">
                    <div style="display:flex; flex-direction:column; gap:5px;">
                        <div style="display:flex; gap:5px;">
                            ${canCancel ? `<button class="btn-cancel-order" onclick="cancelOrder('${o.id}')" style="flex:1; font-size:12px; font-weight:700; padding:6px 8px; background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:7px; cursor:pointer;">${window.t('btn_cancel', 'Cancel')}</button>` : ''}
                            ${isDraft ? `<button class="btn-cancel-order" onclick="deleteDraftOrder('${o.id}')" style="flex:1; font-size:12px; font-weight:700; padding:6px 8px; background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:7px; cursor:pointer;">${window.t('btn_delete_draft', '삭제')}</button>` : ''}
                            <button onclick="reOrder('${o.id}')" style="flex:1; height:30px; font-size:12px; font-weight:700; background:#eef2ff; color:#4f46e5; border:1px solid #c7d2fe; border-radius:7px; cursor:pointer; white-space:nowrap;">${window.t('btn_reorder', 'Reorder')}</button>
                            ${(Array.isArray(items) && items.length>0 && items[0] && items[0].product && items[0].product.code) ? `<button onclick="pickOrderItemToEdit('${o.id}')" style="flex:1; height:30px; font-size:12px; font-weight:700; background:#fef3c7; color:#b45309; border:1px solid #fde68a; border-radius:7px; cursor:pointer; white-space:nowrap;" title="${window.t('btn_edit_order_hint','옵션·파일을 바꿔서 다시 담기')}">✎ ${window.t('btn_edit_item','수정')}</button>` : ''}
                        </div>
                        <div style="position:relative;">
                            <button onclick="toggleDocDropdown(event, '${o.id}')" style="width:100%; height:30px; font-size:12px; font-weight:700; background:#1e3a8a; color:#fff; border:1px solid #1e3a8a; border-radius:7px; cursor:pointer;">${window.t('btn_documents', 'Documents')} ▾</button>
                            <div id="docDrop-${o.id}" class="doc-dropdown" style="display:none; position:absolute; bottom:100%; left:0; right:0; background:white; border:1px solid #e2e8f0; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.15); z-index:100; margin-bottom:4px; overflow:hidden;">
                                <div onclick="downloadOrderDoc('${o.id}','quotation')" style="padding:7px 10px; font-size:11px; cursor:pointer; border-bottom:1px solid #f1f5f9;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='white'">${window.t('doc_quotation', 'Quotation')}</div>
                                <div onclick="downloadOrderDoc('${o.id}','receipt')" style="padding:7px 10px; font-size:11px; cursor:pointer; border-bottom:1px solid #f1f5f9;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='white'">${window.t('doc_receipt', 'Receipt')}</div>
                                <div onclick="downloadOrderDoc('${o.id}','order_sheet')" style="padding:7px 10px; font-size:11px; cursor:pointer; border-bottom:1px solid #f1f5f9;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='white'">${window.t('doc_order_sheet', 'Work Order')}</div>
                                <div onclick="downloadOrderDoc('${o.id}','statement')" style="padding:7px 10px; font-size:11px; cursor:pointer; ${(typeof window._hasCardReceipt === 'function' && window._hasCardReceipt(o)) ? 'border-bottom:1px solid #f1f5f9;' : ''}" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='white'">${window.t('doc_statement', 'Invoice')}</div>
                                ${(typeof window._hasCardReceipt === 'function' && window._hasCardReceipt(o)) ? `<div onclick="openCardReceipt('${o.id}')" style="padding:7px 10px; font-size:11px; cursor:pointer;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='white'">${window.t('doc_card_sales', 'Card Receipt')}</div>` : ''}
                            </div>
                        </div>
                    </div>
                </td>
            </tr>
            ${_orderDetailBlock(o) ? `<tr class="order-detail-row"><td colspan="5" style="padding:0 16px 14px;">${_orderDetailBlock(o)}</td></tr>` : ''}`;
        }
    });
}

async function cancelOrder(orderId) {
    try {
        // 주문 결제상태 확인
        const { data: order } = await sb.from('orders').select('payment_status, status').eq('id', orderId).single();
        const isPaid = order && ['결제완료', '입금확인', '카드결제완료', '입금확인됨', 'paid'].includes(order.payment_status);

        // 제작 진입 후에는 고객 취소 불가
        const productionStatuses = ['칼선작업', '제작중', '완료됨', '발송완료', '배송완료', '구매확정'];
        if (order && productionStatuses.includes(order.status)) {
            showToast(window.t('msg_cancel_not_allowed', '제작이 시작된 주문은 고객센터에 문의해주세요.'), 'warn');
            return;
        }

        if (isPaid) {
            // ★ 결제완료 주문 → 환불대기로 이동 (본사 승인 대기)
            if (!confirm(window.t('confirm_refund_request', "환불을 요청하시겠습니까?\n본사 확인 후 환불이 진행됩니다."))) return;
            showToast(window.t('msg_refund_processing', '환불 요청 중...'), 'info');
            const { error } = await sb.from('orders').update({ status: '취소됨', payment_status: '환불대기' }).eq('id', orderId);
            if (error) throw error;
            showToast(window.t('msg_refund_requested', '환불 요청이 접수되었습니다. 본사 확인 후 환불이 처리됩니다.'), 'success');
        } else {
            // 미결제 주문 → 즉시 취소 (환불할 금액 없음)
            if (!confirm(window.t('confirm_cancel_unpaid', "주문을 취소하시겠습니까?"))) return;
            const { error } = await sb.from('orders').update({ status: '취소됨', payment_status: '주문취소' }).eq('id', orderId);
            if (error) throw error;
            // 2026-06-15: 미결제 취소 시 연결된 design_requests 도 같이 정리 (디자이너 보드 고아 의뢰 방지).
            //   - items[].design_request_id (디자인의뢰 결제 흐름)
            //   - description 의 [ORDER_ID:<id> 태그 (칼선작업 흐름)
            //   디자이너가 이미 'claimed' 한 의뢰는 보존 — open / payment_pending 만 삭제.
            try {
                const dreqIds = new Set();
                let items = order && order.items;
                if (typeof items === 'string') { try { items = JSON.parse(items); } catch(_){} }
                (items || []).forEach(it => {
                    const rid = it && (it.design_request_id || it._designRequestId);
                    if (rid) dreqIds.add(rid);
                });
                try {
                    const byTag = await sb.from('design_requests').select('id').ilike('description', '%[ORDER_ID:' + orderId + ' %');
                    (byTag.data || []).forEach(r => dreqIds.add(r.id));
                } catch (_) {}
                if (dreqIds.size > 0) {
                    const rowsCheck = await sb.from('design_requests').select('id, status').in('id', Array.from(dreqIds));
                    const deletable = (rowsCheck.data || []).filter(r => r.status === 'open' || r.status === 'payment_pending').map(r => r.id);
                    if (deletable.length > 0) {
                        try { await sb.from('design_bids').delete().in('request_id', deletable); } catch(_) {}
                        try { await sb.from('design_reviews').delete().in('request_id', deletable); } catch(_) {}
                        try { await sb.from('design_requests').delete().in('id', deletable); } catch(_) {}
                    }
                }
            } catch (eDR) { console.warn('[cancelOrder design_requests cleanup]', eDR); }
            showToast(window.t('msg_cancel_done', '주문이 취소되었습니다.'), 'success');
        }
    } catch (e) {
        console.error('Cancel request error:', e);
        showToast(window.t('msg_cancel_request_failed', '취소 요청 실패. 고객센터에 문의하세요.'), 'error');
    }

    loadOrders();
}

// 2026-10-07(#57 박성희): 임시작성(미결제 초안) 삭제 + 사용된 포인트/쿠폰 복구.
//   임시작성엔 '취소' 버튼이 없어 고객이 못 지우고, 쓴 쿠폰이 묶여있던 문제.
async function deleteDraftOrder(orderId) {
    try {
        const { data: order } = await sb.from('orders').select('status, user_id, discount_amount, items').eq('id', orderId).single();
        if (!order) { showToast(window.t('msg_order_not_found', '주문을 찾을 수 없습니다.'), 'error'); return; }
        if (order.status !== '임시작성') { showToast(window.t('msg_draft_only_delete', '임시작성 주문만 삭제할 수 있습니다.'), 'warn'); return; }
        if (!confirm(window.t('confirm_delete_draft', '이 임시작성을 삭제하시겠습니까?\n사용한 포인트·쿠폰은 복구됩니다.'))) return;

        // 1) 포인트/쿠폰 복구 — 이 주문으로 실제 차감된 wallet_logs(usage_*) 가 있으면 환원 (usage_refund 마커로 중복복구 방지).
        //    임시작성은 보통 결제 전이라 차감이 없지만, 혹시 차감됐다면 되돌린다.
        try {
            if (currentUser && currentUser.id) {
                const { data: used } = await sb.from('wallet_logs').select('id, amount, type').eq('related_order_id', orderId);
                const spent = (used || []).filter(r => (r.amount || 0) < 0);
                const already = (used || []).some(r => r.type === 'usage_refund');
                if (spent.length && !already) {
                    const restore = spent.reduce((s, r) => s + Math.abs(r.amount || 0), 0);
                    if (restore > 0) {
                        const { data: m } = await sb.from('profiles').select('mileage').eq('id', currentUser.id).maybeSingle();
                        await sb.from('profiles').update({ mileage: (m && m.mileage || 0) + restore }).eq('id', currentUser.id);
                        await sb.from('wallet_logs').insert({ user_id: currentUser.id, type: 'usage_refund', amount: restore, description: `임시작성 삭제 포인트 복구 (주문번호: ${orderId})`, related_order_id: orderId });
                    }
                }
            }
        } catch (eM) { console.warn('[deleteDraftOrder restore]', eM); }

        // 2) 연결 design_requests 정리 (open/payment_pending 만 — cancelOrder 와 동일 규칙)
        try {
            const dreqIds = new Set();
            let items = order.items;
            if (typeof items === 'string') { try { items = JSON.parse(items); } catch (_) {} }
            (items || []).forEach(it => { const rid = it && (it.design_request_id || it._designRequestId); if (rid) dreqIds.add(rid); });
            try { const byTag = await sb.from('design_requests').select('id').ilike('description', '%[ORDER_ID:' + orderId + ' %'); (byTag.data || []).forEach(r => dreqIds.add(r.id)); } catch (_) {}
            if (dreqIds.size > 0) {
                const rowsCheck = await sb.from('design_requests').select('id, status').in('id', Array.from(dreqIds));
                const deletable = (rowsCheck.data || []).filter(r => r.status === 'open' || r.status === 'payment_pending').map(r => r.id);
                if (deletable.length > 0) {
                    try { await sb.from('design_bids').delete().in('request_id', deletable); } catch (_) {}
                    try { await sb.from('design_reviews').delete().in('request_id', deletable); } catch (_) {}
                    try { await sb.from('design_requests').delete().in('id', deletable); } catch (_) {}
                }
            }
        } catch (eDR) { console.warn('[deleteDraftOrder design_requests]', eDR); }

        // 3) 주문 삭제 (RLS 로 delete 막히면 '취소됨' 으로 폴백)
        const del = await sb.from('orders').delete().eq('id', orderId);
        if (del.error) {
            await sb.from('orders').update({ status: '취소됨', payment_status: '주문취소' }).eq('id', orderId);
        }
        showToast(window.t('msg_draft_deleted', '임시작성이 삭제되었습니다.'), 'success');
    } catch (e) {
        console.error('deleteDraftOrder error:', e);
        showToast(window.t('msg_delete_failed', '삭제 실패. 고객센터에 문의하세요.'), 'error');
    }
    loadOrders();
}
window.deleteDraftOrder = deleteDraftOrder;

async function reOrder(orderId) {
    const order = window.myOrdersData?.find(o => o.id == orderId);
    if (!order) return;

    let items = [];
    try { items = (typeof order.items === 'string') ? JSON.parse(order.items) : order.items; } catch(e) {}

    if (confirm(window.t('confirm_reorder', "Add these items to cart again?"))) {
        items.forEach(item => {
            const newItem = { ...item, uid: Date.now() + Math.random() };
            cartData.push(newItem);
        });
        try { localStorage.setItem(`chameleon_cart_${currentUser.id}`, JSON.stringify(cartData)); } catch(e) {}
        if(confirm(window.t('confirm_go_to_cart', "Go to cart?"))) {
            try { localStorage.setItem('open_cart_on_load', 'true'); } catch(e) {}
            location.href = 'index.html';
        }
    }
}

// 2026-06-01: 주문에 항목이 2개 이상이면 어떤 항목을 수정할지 prompt 로 묻고 진입.
//   1개면 그냥 첫번째 항목 수정 흐름.
window.pickOrderItemToEdit = function(orderId) {
    const order = window.myOrdersData?.find(o => String(o.id) === String(orderId));
    if (!order) return;
    let items = [];
    try { items = (typeof order.items === 'string') ? JSON.parse(order.items) : (order.items || []); } catch(e) {}
    items = items.filter(it => it && it.product && it.product.code);
    if (items.length === 0) {
        alert(window.t('msg_item_cannot_edit','이 항목은 수정할 수 없습니다 (상품 정보 누락)'));
        return;
    }
    if (items.length === 1) { window.editOrderItem(orderId, 0); return; }
    // 2개 이상 — 간단한 prompt 로 번호 선택
    let msg = window.t('msg_pick_item','수정할 항목 번호를 입력하세요:') + '\n';
    items.forEach((it, i) => {
        const nm = it.productName || (it.product && it.product.name) || it.name || ('Item #' + (i+1));
        msg += `${i+1}. ${nm}\n`;
    });
    const ans = prompt(msg, '1');
    if (!ans) return;
    const idx = parseInt(ans, 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= items.length) {
        alert(window.t('msg_invalid_pick','잘못된 번호입니다'));
        return;
    }
    window.editOrderItem(orderId, idx);
};

// 2026-06-01: 주문 항목 1개를 모달에 다시 열어 수정 후 장바구니에 담기.
//   simple_order.js 의 window._soOrderEditItem 이 모달 복원을 담당.
//   기존 주문 자체를 수정하지는 않음 (paid order는 manager 워크플로) — 사용자가 모달에서
//   "장바구니에 다시 담기" 누르면 새 cart item 으로 들어가고, 그 다음 결제하면 신규 주문.
window.editOrderItem = async function(orderId, itemIdx) {
    const order = window.myOrdersData?.find(o => String(o.id) === String(orderId));
    if (!order) { alert(window.t('msg_order_not_found','Order not found')); return; }
    let items = [];
    try { items = (typeof order.items === 'string') ? JSON.parse(order.items) : (order.items || []); } catch(e) {}
    const item = items[itemIdx];
    if (!item || !item.product || !item.product.code) {
        alert(window.t('msg_item_cannot_edit','이 항목은 수정할 수 없습니다 (상품 정보 누락)'));
        return;
    }
    // index.html 로 이동 후 모달 열기 — _soOrderEditItem 호출은 페이지 로드 후 실행
    try { localStorage.setItem('chameleon_pending_edit', JSON.stringify({ item: item, ts: Date.now() })); } catch(e) {}
    location.href = 'index.html';
};

// [수정] 마켓플레이스 판매 작품 로드 (admin_products + partner_settlements 연동)
async function loadMySales() {
    const grid = document.getElementById('mySalesGrid');
    if(!grid) return;
    grid.innerHTML = window.t('msg_loading', 'Loading...');

    const lang = window.CURRENT_LANG || 'kr';
    const cfg = window.SITE_CONFIG || {};
    const country = cfg.COUNTRY || 'KR';
    const currUnit = { KR: '원', JP: '¥', US: '$', CN: '¥', AR: '$', ES: '€', DE: '€', FR: '€' }[country] || '$';
    const rateMap = cfg.CURRENCY_RATE || { KR:1, JP:0.2, US:0.002 };
    const rate = (typeof rateMap === 'object') ? (rateMap[country] || 1) : (rateMap || 1);

    // 1. 내가 등록한 마켓플레이스 작품 조회 (partner_id = currentUser.id)
    const { data: products } = await sb.from('admin_products')
        .select('code, name, name_jp, name_us, img_url, price, category, created_at, partner_status')
        .eq('partner_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(200);

    // 2. 내 작품 판매 정산 내역 조회
    const { data: settlements } = await sb.from('partner_settlements')
        .select('item_code, commission_amount, settlement_status, created_at')
        .eq('partner_id', currentUser.id)
        .order('created_at', { ascending: false });

    // 작품코드별 정산 집계
    const salesMap = {};
    let totalRevenue = 0;
    let totalSold = 0;
    if (settlements) {
        settlements.forEach(s => {
            const code = s.item_code;
            if (!salesMap[code]) salesMap[code] = { count: 0, revenue: 0, pending: 0 };
            salesMap[code].count++;
            totalSold++;
            const amt = s.commission_amount || 0;
            // 수익 = completed + pending 모두 합산 (정산 완료/대기 구분 없이 총 수익)
            salesMap[code].revenue += amt;
            totalRevenue += amt;
            if (s.settlement_status !== 'completed') {
                salesMap[code].pending += amt;
            }
        });
    }

    // 작품 그룹핑: 같은 img_url 기준으로 대표 1개만 표시
    const artworkGroups = {};
    if (products) {
        products.forEach(p => {
            const imgKey = p.img_url || p.code;
            if (!artworkGroups[imgKey]) {
                artworkGroups[imgKey] = {
                    name: country === 'JP' ? (p.name_jp || p.name) : country === 'US' ? (p.name_us || p.name) : p.name,
                    img_url: p.img_url,
                    category: p.category,
                    created_at: p.created_at,
                    status: p.partner_status,
                    codes: [],
                    totalSold: 0,
                    totalRevenue: 0,
                    totalPending: 0
                };
            }
            artworkGroups[imgKey].codes.push(p.code);
            const s = salesMap[p.code];
            if (s) {
                artworkGroups[imgKey].totalSold += s.count;
                artworkGroups[imgKey].totalRevenue += s.revenue;
                artworkGroups[imgKey].totalPending += s.pending;
            }
        });
    }

    const groups = Object.values(artworkGroups);

    if (groups.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px; color:#999;">
            <i class="fa-solid fa-store" style="font-size:40px; color:#cbd5e1; margin-bottom:12px;"></i><br>
            ${window.t('msg_no_sales', '등록된 판매 작품이 없습니다.')}<br>
            <a href="index.html" style="color:#6366f1; font-weight:600; margin-top:8px; display:inline-block;">
                ${window.t('msg_go_upload', '작품 등록하러 가기')} →
            </a>
        </div>`;
        // 상단 통계 초기화
        _updateSalesStats(0, 0, 0, currUnit, rate);
        return;
    }

    // 상단 통계 업데이트
    _updateSalesStats(groups.length, totalSold, totalRevenue, currUnit, rate);

    grid.innerHTML = '';
    groups.forEach(g => {
        const displayRevenue = Math.round(g.totalRevenue * rate);
        const displayPending = Math.round(g.totalPending * rate);
        const statusBadge = g.status === 'approved'
            ? `<span style="background:#dcfce7; color:#16a34a; padding:2px 8px; border-radius:10px; font-size:10px; font-weight:700;">${window.t('status_on_sale', '판매중')}</span>`
            : `<span style="background:#fef3c7; color:#a16207; padding:2px 8px; border-radius:10px; font-size:10px; font-weight:700;">${window.t('status_pending', '심사중')}</span>`;

        let revenueHtml = '';
        if (g.totalSold > 0) {
            revenueHtml = `<div style="margin-top:6px; font-size:12px; color:#16a34a; font-weight:700;">
                <i class="fa-solid fa-coins"></i> ${window.t('label_revenue', '수익')}: ${displayRevenue.toLocaleString()}${currUnit}
            </div>`;
            if (displayPending > 0) {
                revenueHtml += `<div style="font-size:11px; color:#a16207;">(${window.t('label_pending_of', '정산대기 포함')}: ${displayPending.toLocaleString()}${currUnit})</div>`;
            }
        }

        grid.innerHTML += `
            <div class="mp-design-card" style="position:relative;">
                <img src="${g.img_url}" class="mp-design-thumb" style="height:150px; object-fit:cover;">
                <div class="mp-design-body">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <div style="font-weight:bold; font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">${g.name || window.t('msg_untitled', 'Untitled')}</div>
                        ${statusBadge}
                    </div>
                    <div style="font-size:11px; color:#94a3b8; margin-top:2px;">${g.category || ''} · ${window.t('label_sold', '판매')} ${g.totalSold}${window.t('unit_count', '건')}</div>
                    ${revenueHtml}
                </div>
            </div>`;
    });
}

function _updateSalesStats(productCount, soldCount, revenueKRW, currUnit, rate) {
    const el1 = document.getElementById('salesProductCount');
    const el2 = document.getElementById('salesTotalSold');
    const el3 = document.getElementById('salesTotalRevenue');
    const el4 = document.getElementById('totalSalesPoint');
    const displayRevenue = Math.round(revenueKRW * rate);
    if (el1) el1.textContent = productCount;
    if (el2) el2.textContent = soldCount + (window.t('unit_count', '건') || '건');
    if (el3) el3.textContent = displayRevenue.toLocaleString() + currUnit;
    if (el4) el4.textContent = displayRevenue.toLocaleString() + currUnit;
}

// [수정] 출금 모달 열기 (예치금 deposit 조회)
function openWithdrawModal() {
    const cfg = window.SITE_CONFIG || {};
    const country = cfg.COUNTRY || 'KR';
    const currUnit = { KR: '원', JP: '¥', US: '$', CN: '¥', AR: '$', ES: '€', DE: '€', FR: '€' }[country] || '$';

    sb.from('profiles').select('deposit').eq('id', currentUser.id).single().then(({data}) => {
        const currentDeposit = data?.deposit || 0;
        const displayAmount = fmtMoney(currentDeposit).replace(/[원¥$]/g, '').trim();
        document.getElementById('wdCurrentMileage').innerText = displayAmount;
        const wdCurrLabel = document.getElementById('wdCurrencyLabel');
        if (wdCurrLabel) wdCurrLabel.innerText = currUnit;
        document.getElementById('withdrawModal').style.display = 'flex';
    });
}

// [신규] 출금 신청
async function requestWithdrawal() {
    const amt = parseInt(document.getElementById('wdAmount').value);
    const bank = document.getElementById('wdBank').value;
    const acc = document.getElementById('wdAccount').value;
    const holder = document.getElementById('wdHolder').value;
    const phone = document.getElementById('wdPhone') ? document.getElementById('wdPhone').value : '';
    const rrn = document.getElementById('wdRRN') ? document.getElementById('wdRRN').value : '';

    const curEl = document.getElementById('wdCurrentMileage');
    const cur = curEl ? parseInt(curEl.innerText.replace(/,/g,'')) : 0;

    const cfg = window.SITE_CONFIG || {};
    const wdCountry = cfg.COUNTRY || 'KR';
    const wdRate = (cfg.CURRENCY_RATE && cfg.CURRENCY_RATE[wdCountry]) || 1;
    const minAmounts = { 'KR': 1000, 'JP': 200, 'US': 20 };
    const minLocal = minAmounts[wdCountry] || 1000;
    if(!amt || amt < minLocal) { showToast(window.t('msg_min_withdraw', `Minimum withdrawal amount is ${minLocal}.`), 'warn'); return; }
    if(amt > cur) { showToast(window.t('msg_insufficient_deposit', "Insufficient deposit balance."), 'warn'); return; }

    if(!bank || !acc || !holder) { showToast(window.t('msg_enter_bank_info', "Please enter bank account info."), 'warn'); return; }
    if(!phone || !rrn) { showToast(window.t('msg_enter_contact_id', "Please enter contact and ID number."), 'warn'); return; }

    if(!confirm(window.t('confirm_withdraw_request', `입력하신 정보로 출금을 신청하시겠습니까?\n(입력 정보 오류 시 입금이 지연될 수 있습니다.)`))) return;

    // 역환산: 사용자 입력(현지 통화) → KRW로 변환하여 DB 저장
    const amtKRW = Math.round(amt / wdRate);

    try {
        const { error: reqError } = await sb.from('withdrawal_requests').insert({
            user_id: currentUser.id,
            amount: amtKRW,
            bank_name: bank, 
            account_number: acc, 
            account_holder: holder,
            contact_phone: phone,
            rrn: rrn,
            status: 'pending'
        });

        if (reqError) throw reqError;

        // ★ [중요] 예치금(deposit)에서 차감 (KRW 기준)
        // cur는 표시용(환산된 값)이므로 KRW로 역환산하여 차감
        const curKRW = Math.round(cur / wdRate);
        const { error: profileError } = await sb.from('profiles')
            .update({ deposit: curKRW - amtKRW })
            .eq('id', currentUser.id);

        if (profileError) throw profileError;

        const wdDesc = window.t('label_withdrawal', 'Withdrawal') + `(${bank})`;
        await sb.from('wallet_logs').insert({
            user_id: currentUser.id, type: 'withdraw_req', amount: -amtKRW, description: wdDesc
        });

        showToast(window.t('msg_withdraw_success', "출금 신청이 완료되었습니다.\n관리자 확인 후(D+5일 내) 입금됩니다."), 'success');
        document.getElementById('withdrawModal').style.display = 'none';
        
        // 초기화
        document.getElementById('wdAmount').value = '';
        loadDashboardStats();

    } catch (e) {
        console.error(e);
        showToast(window.t('err_prefix', "Error: ") + e.message, 'error');
    }
}

// [7] 입출금 내역 로드
async function loadWalletLogs() {
    const tbody = document.getElementById('walletListBody');
    if(!tbody) return;

    const { data: logs } = await sb.from('wallet_logs')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(20);

    if(!logs || logs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:30px;">${window.t('msg_no_records', 'No records found.')}</td></tr>`;
        return;
    }

    tbody.innerHTML = '';
    logs.forEach(log => {
        const isPlus = log.amount > 0;
        const color = isPlus ? '#2563eb' : '#ef4444';
        const sign = isPlus ? '+' : '';
        const isReferral = log.type === 'referral_bonus';

        let typeName = window.t('label_other', 'Other');
        if(isReferral) typeName = window.t('referral_badge', '추천');
        else if(log.type?.includes('deposit')) typeName = window.t('label_deposit', 'Deposit');
        else if(log.type?.includes('payment')) typeName = window.t('label_payment', 'Payment');
        else if(log.type?.includes('withdraw')) typeName = window.t('label_withdrawal', 'Withdrawal');
        else if(log.type?.includes('admin')) typeName = window.t('label_admin_adjust', 'Admin Adjust');
        else if(log.type === 'artwork_revenue') typeName = window.t('label_artwork_revenue', '작품수익');
        else if(log.type === 'contributor_reward') typeName = window.t('label_contributor_reward', '기여보상');

        const badgeStyle = isReferral
            ? 'background:linear-gradient(135deg,#ede9fe,#e0e7ff); color:#7c3aed; border:1px solid #a78bfa; font-weight:bold;'
            : 'background:#f1f5f9; color:#64748b;';

        let descHtml = log.description || '-';
        if (isReferral) {
            // ##REFERRAL##이름##주문번호## 구조화 포맷 파싱
            let refDesc = log.description || '';
            const refMatch = refDesc.match(/##REFERRAL##(.+?)##(.+?)##/);
            if (refMatch) {
                const buyerName = refMatch[1];
                const orderNum = refMatch[2];
                refDesc = window.t('referral_log_desc', '{name}님의 추천으로 예치금이 적립되었습니다.')
                    .replace('{name}', buyerName)
                    + ` (${window.t('label_order_num', '주문')}: ${orderNum})`;
            }
            descHtml = `<div style="font-weight:600; color:#6d28d9;">${refDesc}</div>
                <div style="margin-top:4px; font-size:11px; color:#666; line-height:1.5; background:#f5f3ff; padding:6px 10px; border-radius:6px; border-left:3px solid #7c3aed;">
                    ${window.t('referral_log_info', '예치금은 현금처럼 사용 가능합니다. 출금 시 3.3%의 세금이 공제됩니다.')}
                </div>`;
        }

        tbody.innerHTML += `
            <tr${isReferral ? ' style="background:#faf5ff;"' : ''}>
                <td>${new Date(log.created_at).toLocaleDateString()}</td>
                <td><span class="status-badge" style="${badgeStyle}">${isReferral ? '🎁 ' : ''}${typeName}</span></td>
                <td>${descHtml}</td>
                <td style="text-align:right; font-weight:bold; color:${isReferral ? '#7c3aed' : color};">${sign}${log.amount.toLocaleString()}</td>
            </tr>`;
    });
}

async function logout() {
    if(confirm(window.t('confirm_logout', "Log out?"))) {
        await sb.auth.signOut();
        location.href = 'index.html';
    }
}
// [수정됨] 오타 수정 완료된 함수
window.checkBidsForOrder = async function(orderId) {
    // 1. 입찰 내역 조회
    const { data: bids, error } = await sb.from('bids')
        .select('*')
        .eq('order_id', orderId)
        .order('price', { ascending: true });

    if(error || !bids || bids.length === 0) {
        showToast(window.t('msg_no_bids_yet', "No bids received yet.\nPartners are reviewing. Please wait."), 'info');
        return;
    }

    // 2. 파트너 평점 정보 조회
    // (여기서 map(b => ...) 부분은 안전하지만, 아래쪽 forEach에서 헷갈리지 않게 bid로 통일합니다)
    const partnerIds = bids.map(bid => bid.partner_id); 
    let profileMap = {};
    
    try {
        const { data: profiles } = await sb.from('profiles')
            .select('id, avg_rating, review_count, company_name')
            .in('id', partnerIds);
        
        if(profiles) {
            profiles.forEach(p => { profileMap[p.id] = p; });
        }
    } catch(e) {
        console.warn("평점 로드 실패:", e);
    }

    // 3. 모달 UI 생성
    const old = document.getElementById('bidListModal');
    if(old) old.remove();

    let listHtml = '';
    
    // ★ 여기가 문제였을 수 있습니다. bid로 통일합니다.
    bids.forEach(bid => {
        const isSelected = bid.status === 'selected';
        
        // 파트너 정보 (없으면 기본값)
        const partnerInfo = profileMap[bid.partner_id] || { avg_rating: 0, review_count: 0, company_name: bid.company_name };

        // 별점 생성
        const score = partnerInfo.avg_rating || 0;
        let stars = '';
        for(let i=0; i<5; i++) stars += i < Math.round(score) ? '⭐' : '<span style="opacity:0.3">⭐</span>';

        // 후기 보기 링크
        const reviewText = partnerInfo.review_count > 0
            ? `<span style="font-size:11px; color:#64748b; text-decoration:underline; cursor:pointer;" onclick="viewPartnerReviews('${bid.partner_id}')">${window.t('btn_view_reviews', 'View Reviews')} (${partnerInfo.review_count})</span>`
            : `<span style="font-size:11px; color:#ccc;">${window.t('msg_no_reviews', 'No reviews')}</span>`;

        let actionArea = '';
        if(isSelected) {
            actionArea = `
                <div style="margin-top:10px; padding:10px; background:#dcfce7; border:1px solid #bbf7d0; border-radius:8px; text-align:center;">
                    <div style="font-weight:bold; color:#166534; font-size:14px;">${window.t('msg_selection_complete', 'Selection Complete')}</div>
                    <div style="font-size:18px; font-weight:900; color:#1e293b; margin-top:5px;">${bid.partner_phone}</div>
                    <div style="font-size:12px; color:#166534;">${window.t('msg_contact_partner', 'Contact this number to arrange a schedule.')}</div>
                </div>`;
        } else {
            actionArea = `<button onclick="window.selectBid('${bid.id}', '${bid.order_id}')" class="btn-round primary" style="width:100%; margin-top:10px; height:40px; justify-content:center;">${window.t('btn_select_partner', 'Select This Partner')}</button>`;
        }

        listHtml += `
            <div style="padding:20px; border:1px solid #e2e8f0; border-radius:12px; margin-bottom:15px; background:white; box-shadow:0 2px 5px rgba(0,0,0,0.05);">
                <div style="display:flex; justify-content:space-between; align-items:start; margin-bottom:5px;">
                    <div>
                        <div style="font-weight:bold; font-size:16px; color:#1e293b;">${partnerInfo.company_name || window.t('label_partner', 'Partner')}</div>
                        <div style="margin-top:2px;">${stars} <span style="font-size:12px; font-weight:bold; color:#1e293b;">${score.toFixed(1)}</span> ${reviewText}</div>
                    </div>
                    <div style="font-weight:800; color:#6366f1; font-size:18px;">${bid.price.toLocaleString()}</div>
                </div>
                <div style="background:#f8fafc; padding:10px; border-radius:8px; font-size:13px; color:#475569; line-height:1.5; margin-top:10px;">
                    "${bid.message}"
                </div>
                ${actionArea}
            </div>
        `;
    });

    const modalHtml = `
        <div id="bidListModal" class="modal-overlay" style="display:flex; position:fixed; inset:0; background:rgba(0,0,0,0.5); z-index:9999; align-items:center; justify-content:center; backdrop-filter:blur(2px);">
            <div class="modal-box" style="width:450px; max-width:95vw; max-height:85vh; overflow-y:auto; background:#f8fafc; padding:0; border-radius:16px; box-shadow:0 10px 30px rgba(0,0,0,0.2);">
                <div style="background:white; padding:20px; border-bottom:1px solid #e2e8f0; position:sticky; top:0; z-index:10;">
                    <h3 style="margin:0; font-size:18px;">${window.t('msg_received_bids', 'Received Bids')} (${bids.length})</h3>
                    <p style="color:#64748b; font-size:13px; margin:5px 0 0 0;">${window.t('msg_compare_bids', 'Compare prices and ratings to select a partner.')}</p>
                </div>
                <div style="padding:20px;">
                    ${listHtml}
                </div>
                <div style="padding:15px; text-align:center;">
                    <button onclick="document.getElementById('bidListModal').remove()" class="btn-round" style="width:100%; background:#e2e8f0; color:#334155; border:none; height:45px; justify-content:center;">${window.t('btn_close', 'Close')}</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
};

// [추가] 파트너 후기 모달 보기 함수 (함수가 없다면 추가)
window.viewPartnerReviews = async function(partnerId) {
    const { data: reviews } = await sb.from('partner_reviews')
        .select('*')
        .eq('partner_id', partnerId)
        .order('created_at', {ascending: false})
        .limit(10);

    let html = '';
    if(!reviews || reviews.length === 0) {
        html = `<div style="padding:20px; text-align:center; color:#999;">${window.t('msg_no_reviews', 'No reviews registered.')}</div>`;
    } else {
        reviews.forEach(r => {
            let stars = '⭐'.repeat(r.rating);
            html += `
                <div style="border-bottom:1px solid #eee; padding:10px 0;">
                    <div style="font-size:12px; color:#f59e0b;">${stars}</div>
                    <div style="font-size:13px; color:#333; margin-top:4px;">${r.comment}</div>
                    <div style="font-size:11px; color:#aaa; margin-top:2px;">${new Date(r.created_at).toLocaleDateString()}</div>
                </div>
            `;
        });
    }

    const reviewModal = document.createElement('div');
    reviewModal.style.cssText = "position:fixed; inset:0; z-index:20001; background:rgba(0,0,0,0.3); display:flex; justify-content:center; align-items:center;";
    reviewModal.innerHTML = `
        <div style="background:white; width:350px; max-width:95vw; padding:20px; border-radius:12px; max-height:60vh; overflow-y:auto; box-shadow:0 10px 25px rgba(0,0,0,0.2);">
            <h4 style="margin:0 0 10px 0;">${window.t('label_partner_reviews', 'Partner Reviews')}</h4>
            ${html}
            <button onclick="this.parentElement.parentElement.remove()" style="width:100%; margin-top:15px; padding:10px; border:1px solid #ddd; background:white; border-radius:8px; cursor:pointer;">${window.t('btn_close', 'Close')}</button>
        </div>
    `;
    document.body.appendChild(reviewModal);
};

// [파트너 선택 실행 함수] (함수가 없다면 추가)
// [파트너 선택 실행 함수] (수정됨: 고객 연락처 입력)
window.selectBid = async function(bidId, orderId) {
    // 1. 고객 연락처 입력받기
    const phoneDefault = {KR:'010-', JP:'090-', US:'+1-'}[(window.SITE_CONFIG||{}).COUNTRY] || '010-';
    const myPhone = prompt(window.t('prompt_enter_phone', "Enter your phone number to share with the partner:"), phoneDefault);

    if(!myPhone) { showToast(window.t('msg_phone_required', "Phone number is required to connect with the partner."), 'warn'); return; }

    if(!confirm(window.t('confirm_select_partner', `Share your number (${myPhone}) with the partner\nand confirm this selection?`))) return;

    // 2. 해당 입찰 승인
    const { error: err1 } = await sb.from('bids').update({ status: 'selected' }).eq('id', bidId);
    if(err1) { showToast(window.t('err_prefix', "Error: ") + err1.message, 'error'); return; }

    // 3. 나머지 입찰 거절
    await sb.from('bids').update({ status: 'rejected' }).eq('order_id', orderId).neq('id', bidId);
    
    // 4. 주문 상태 변경 + 고객 연락처 저장
    await sb.from('orders').update({ 
        status: '제작준비',
        selected_customer_phone: myPhone // [핵심] 고객 연락처 저장
    }).eq('id', orderId);

    showToast(window.t('msg_matching_complete', "Matching complete!\nPartner contact info is now available."), 'success');
    document.getElementById('bidListModal').remove();
    
    // 화면 갱신 (입찰 내역 다시 불러와서 매칭된 정보 보여주기)
    window.checkBidsForOrder(orderId);
    loadOrders();
};
// ==========================================
// [고객용] 실시간 입찰 알림 시스템 (TTS)
// ==========================================
let lastBidCountGlobal = 0;

async function monitorMyBids() {
    if (!currentUser) return;

    // 내 주문들에 달린 입찰 개수 조회
    // (복잡한 조인 대신, 내 주문 ID를 먼저 가져오고 입찰 수를 셈)
    const { data: myOrders } = await sb.from('orders').select('id').eq('user_id', currentUser.id).neq('status', '완료됨').neq('status', '취소됨').neq('status', '배송완료').limit(50);

    if (myOrders && myOrders.length > 0) {
        const orderIds = myOrders.map(o => o.id);

        const { count: bidCount } = await sb.from('bids')
            .select('id', { count: 'exact', head: true })
            .in('order_id', orderIds);

        // 이전보다 입찰 수가 늘어났으면 알림
        if (lastBidCountGlobal !== 0 && bidCount > lastBidCountGlobal) {
            speakTTS(window.t('msg_new_bid_notification', "A partner has submitted a bid. Please check the quotes."));
            
            // 현재 보고 있는 탭이 '주문내역'이라면 리스트 새로고침
            const orderTab = document.getElementById('tab-orders');
            if (orderTab && orderTab.classList.contains('active')) {
                loadOrders();
            }
        }
        lastBidCountGlobal = bidCount || 0;
    }
}

function speakTTS(text) {
    // 사용자가 음소거 설정했으면 건너뜀
    if (localStorage.getItem('tts_muted') === 'true') return;
    if ('speechSynthesis' in window) {
        const msg = new SpeechSynthesisUtterance(text);
        const country = (window.SITE_CONFIG || {}).COUNTRY || 'KR';
        msg.lang = { KR: 'ko-KR', JP: 'ja-JP', US: 'en-US', CN: 'zh-CN', AR: 'ar-SA', ES: 'es-ES' }[country] || 'ko-KR';
        msg.rate = 1.0;
        window.speechSynthesis.speak(msg);
    }
}

// 10초마다 입찰 확인
setInterval(monitorMyBids, 10000);
// [신규] 후기 작성 모달 열기
window.openPartnerReviewModal = async function(orderId) {
    // 해당 주문의 파트너(입찰 승자) 찾기
    const { data: bids } = await sb.from('bids').select('partner_id').eq('order_id', orderId).eq('status', 'selected').single();
    
    if(!bids || !bids.partner_id) {
        showToast(window.t('msg_no_matched_partner', "No matched partner found."), 'warn');
        return;
    }

    const partnerId = bids.partner_id;
    const rating = prompt(window.t('prompt_enter_rating', "Enter partner rating (1-5):"), "5");
    if(!rating) return;
    
    const comment = prompt(window.t('prompt_enter_review', "Leave a review for other customers:"), window.t('default_review', "Great service and quality work."));
    if(!comment) return;

    // [핵심] partner_reviews 테이블에 저장 (공개용)
    const { error } = await sb.from('partner_reviews').insert({
        order_id: orderId,
        partner_id: partnerId,
        customer_id: currentUser.id,
        rating: parseInt(rating),
        comment: comment
    });

    if (error) {
            showToast((window.t('msg_save_failed') || "Save Failed: ") + error.message, 'error');
        } else {
            await sb.from('orders').update({ status: '구매확정' }).eq('id', orderId);
            showToast(window.t('msg_review_saved') || "Thank you for your review!", 'success');
            loadOrders(); 
        }
};
// [누락된 함수 복구] 5. 내 리뷰/평점 로드
    async function loadMyReviews() {
        if (!myPartnerInfo) return;

        // 평점 정보 표시
        const avg = myPartnerInfo.avg_rating || 0;
        const count = myPartnerInfo.review_count || 0;
        
        const avgEl = document.getElementById('myAvgRating');
        if(avgEl) avgEl.innerText = avg.toFixed(1);
        
        const countEl = document.getElementById('myReviewCount');
        if(countEl) countEl.innerText = count;
        
        let stars = '';
        for(let i=0; i<5; i++) stars += i < Math.round(avg) ? '★' : '☆';
        
        const starEl = document.getElementById('myStarDisplay');
        if(starEl) starEl.innerText = stars;

        // 리뷰 리스트 로드
        const list = document.getElementById('reviewList');
        if(!list) return;

        const { data: reviews } = await sb.from('partner_reviews')
            .select('id, rating, comment, created_at, customer_id')
            .eq('partner_id', myPartnerInfo.id)
            .order('created_at', { ascending: false })
            .limit(50);
            
        list.innerHTML = '';
        if(reviews && reviews.length > 0) {
            reviews.forEach(r => {
                let rStars = '';
                for(let i=0; i<5; i++) rStars += i < r.rating ? '★' : '☆';
                
                list.innerHTML += `
                    <div class="order-card">
                        <div style="color:#f59e0b; font-size:18px; margin-bottom:5px;">${rStars}</div>
                        <div style="font-weight:bold; color:#334155; margin-bottom:10px;">"${r.comment}"</div>
                        <div style="font-size:12px; color:#94a3b8; text-align:right;">${new Date(r.created_at).toLocaleDateString()}</div>
                    </div>
                `;
            });
        } else {
            list.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; color:#999;">${window.t('msg_no_reviews', 'No reviews registered yet.')}</div>`;
        }
    }
    // [신규] 강력한 소리 재생 함수 (마이페이지용)

// ============================================================
// [서류 다운로드] PDF 생성 시스템 (마이페이지 전용)
// ============================================================

// 드롭다운 토글
window.toggleDocDropdown = function(e, orderId) {
    e.stopPropagation();
    // 모든 드롭다운 닫기
    document.querySelectorAll('.doc-dropdown').forEach(d => { if(d.id !== `docDrop-${orderId}`) d.style.display = 'none'; });
    const dd = document.getElementById(`docDrop-${orderId}`);
    dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
};
document.addEventListener('click', () => document.querySelectorAll('.doc-dropdown').forEach(d => d.style.display = 'none'));

// 언어 감지
const _pdfUrlParams = new URLSearchParams(window.location.search);
let _pdfLang = _pdfUrlParams.get('lang');
if (!_pdfLang) {
    const h = window.location.hostname;
    if (h.includes('cafe0101.com')) _pdfLang = 'ja';
    else if (h.includes('cafe3355.com') || h.includes('chameleon.design')) _pdfLang = 'us';
    else _pdfLang = 'kr';
}
const PDF_LANG = _pdfLang.toLowerCase();

// 다국어 라벨
const PDF_LABELS = {
    kr: {
        quote_title: "견 적 서", receipt_title: "영 수 증", statement_title: "거 래 명 세 서", ordersheet_title: "작 업 지 시 서",
        recipient: "[ 수신자 ]", name: "성   명 :", phone: "연 락 처 :", address: "주   소 :",
        provider_labels: ["등록번호", "상      호", "대      표", "주      소", "업      태", "연 락 처"],
        provider_values: ["470-81-02808", "(주)카멜레온프린팅", "조재호", "경기 화성시 우정읍 한말길 72-2", "제조업 / 서비스업", "031-366-1984"],
        headers: ["No", "품목명", "규격/옵션", "수량", "단가", "금액"],
        supply_price: "공급가액 :", vat: "부 가 세 :", discount: "할인금액 :", mileage: "마일리지 :",
        total_amount: "합계금액 (VAT포함)", footer_claim: "위와 같이 청구(영수)합니다.",
        payment_card: "신용카드로 결제되었습니다.", payment_bank: "계좌이체로 결제되었습니다.", payment_deposit: "예치금으로 결제되었습니다.",
        opt_default: "기본 사양", opt_add: "추가 옵션",
        staff_make: "제 작 담 당", staff_check: "검 수 / 출 고", staff_ship: "배 송 담 당",
        os_order_no: "주 문 번 호", os_date: "접 수 일 자", os_customer: "주   문   자", os_phone: "연   락   처",
        os_address: "배 송 주 소", os_request: "요 청 사 항", os_none: "없음", os_unspecified: "미지정",
        os_delivery_date: "배송 희망일", os_prod_spec: "제 작 사 양", os_qty_unit: "개", os_qty_label: "수량",
        os_design_preview: "디자인 시안 확인", os_no_image: "이미지 없음 (파일 별도 확인)"
    },
    ja: {
        quote_title: "御 見 積 書", receipt_title: "領 収 書", statement_title: "納 品 書", ordersheet_title: "発 注 書",
        recipient: "[ ご依頼主 ]", name: "氏   名 :", phone: "連絡先 :", address: "住   所 :",
        provider_labels: ["法人番号", "商      号", "代      表", "住      所", "業      態", "連絡先"],
        provider_values: ["0111-01-111908", "Chameleon printing 株式会社", "洪 志沄", "〒270-0023 千葉県松戸市八ヶ崎七丁目32番地11 3階", "製造業 / サービス業", "+82-31-366-1984"],
        headers: ["No", "品名", "仕様/オプション", "数量", "単価", "金額"],
        supply_price: "税抜金額 :", vat: "消費税 :", discount: "割引金額 :", mileage: "ポイント使用 :",
        total_amount: "合計金額 (税込)", footer_claim: "上記の通り、相違なく領収いたしました。",
        payment_card: "クレジットカード決済完了", payment_bank: "銀行振込完了", payment_deposit: "預り金決済完了",
        opt_default: "基本仕様", opt_add: "追加オプション",
        staff_make: "制作担当", staff_check: "検品/出荷", staff_ship: "配送担当",
        os_order_no: "注文番号", os_date: "受付日", os_customer: "注文者", os_phone: "連絡先",
        os_address: "配送先住所", os_request: "備考・要望", os_none: "なし", os_unspecified: "未指定",
        os_delivery_date: "配送希望日", os_prod_spec: "製作仕様", os_qty_unit: "個", os_qty_label: "数量",
        os_design_preview: "デザインプレビュー", os_no_image: "画像なし（ファイルを別途ご確認ください）"
    },
    us: {
        quote_title: "QUOTATION", receipt_title: "RECEIPT", statement_title: "INVOICE", ordersheet_title: "WORK ORDER",
        recipient: "[ Customer ]", name: "Name :", phone: "Phone :", address: "Addr :",
        provider_labels: ["EIN", "Company", "Owner", "Address", "Type", "Contact"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "Manufacturing / Services", "+82-31-366-1984"],
        headers: ["No", "Item", "Spec/Option", "Qty", "Price", "Amount"],
        supply_price: "Subtotal :", vat: "Sales Tax :", discount: "Discount :", mileage: "Points Used :",
        total_amount: "Grand Total", footer_claim: "Authorized Signature",
        payment_card: "Paid by Credit Card", payment_bank: "Paid by Bank Transfer", payment_deposit: "Paid by Deposit",
        opt_default: "Basic Spec", opt_add: "Add-ons",
        staff_make: "Production", staff_check: "Inspection", staff_ship: "Shipping",
        os_order_no: "Order No.", os_date: "Date", os_customer: "Customer", os_phone: "Phone",
        os_address: "Ship To", os_request: "Notes", os_none: "None", os_unspecified: "TBD",
        os_delivery_date: "Requested Delivery", os_prod_spec: "SPECIFICATIONS", os_qty_unit: "pcs", os_qty_label: "Qty",
        os_design_preview: "Design Preview", os_no_image: "No image (see attached file)"
    }
};
const PTXT = PDF_LABELS[PDF_LANG] || PDF_LABELS['kr'];

// 폰트 설정
const PDF_FONT_CONFIG = {
    kr: { url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf", name: "NanumGothic" },
    jp: { url: "https://fonts.gstatic.com/s/notosansjp/v56/-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFBEj75s.ttf", name: "NotoSansJP" },
    us: { url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/opensans/OpenSans%5Bwdth%2Cwght%5D.ttf", name: "OpenSans" },
    cn: { url: "https://fonts.gstatic.com/s/notosanssc/v40/k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYw.ttf", name: "NotoSansSC" },
    ar: { url: "https://fonts.gstatic.com/s/notosansarabic/v33/nwpxtLGrOAZMl5nJ_wfgRg3DrWFZWsnVBJ_sS6tlqHHFlhQ5l3sQWIHPqzCfyGyvuw.ttf", name: "NotoSansArabic" },
    es: { url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf", name: "Inter" }
};
const _fontKey = { 'ja': 'jp', 'jp': 'jp', 'en': 'us', 'us': 'us', 'kr': 'kr', 'zh': 'cn', 'cn': 'cn', 'ar': 'ar', 'es': 'es' }[PDF_LANG] || 'kr';
const PDF_FONT = PDF_FONT_CONFIG[_fontKey] || PDF_FONT_CONFIG['kr'];
const PDF_FONT_NAME = PDF_FONT.name;
let _pdfFontCache = null;

const STAMP_URL = "https://gdadmin.signmini.com/data/etc/stampImage";

// 헬퍼: hex → CMYK
function _hexCMYK(hex) {
    hex = (hex.charAt(0) === "#") ? hex.substring(1, 7) : hex;
    if (hex.length !== 6) return [0, 0, 0, 1];
    let r = parseInt(hex.substring(0, 2), 16), g = parseInt(hex.substring(2, 4), 16), b = parseInt(hex.substring(4, 6), 16);
    if (r === 0 && g === 0 && b === 0) return [0, 0, 0, 1];
    if (r === 255 && g === 255 && b === 255) return [0, 0, 0, 0];
    let c = 1 - (r / 255), m = 1 - (g / 255), y = 1 - (b / 255), k2 = Math.min(c, Math.min(m, y));
    return [(c - k2) / (1 - k2), (m - k2) / (1 - k2), (y - k2) / (1 - k2), k2];
}

// 헬퍼: 텍스트 그리기
function _dt(doc, text, x, y, opts = {}, colorHex = "#000000") {
    if (!text) return;
    const [c, m, yk, k] = _hexCMYK(colorHex);
    doc.setTextColor(c, m, yk, k);
    doc.setFont(PDF_FONT_NAME, opts.weight || "normal");
    doc.text(String(text), x, y, opts);
}

// 헬퍼: 선 그리기
function _dl(doc, x1, y1, x2, y2, colorHex = "#000000", w = 0.1) {
    const [c, m, yk, k] = _hexCMYK(colorHex);
    doc.setDrawColor(c, m, yk, k); doc.setLineWidth(w); doc.line(x1, y1, x2, y2);
}

// 헬퍼: 셀 그리기
function _dc(doc, x, y, w, h, text, align = 'center', fontSize = 9, isHeader = false) {
    doc.setFontSize(fontSize);
    if (isHeader) { doc.setFillColor(240, 240, 240); doc.rect(x, y, w, h, 'F'); }
    doc.setDrawColor(0); doc.setLineWidth(0.1); doc.rect(x, y, w, h);
    doc.setTextColor(0, 0, 0, 1);
    doc.setFont(PDF_FONT_NAME, isHeader ? 'bold' : 'normal');
    const textX = align === 'left' ? x + 2 : (align === 'right' ? x + w - 2 : x + w / 2);
    if (Array.isArray(text)) {
        const lineH = fontSize * 0.45;
        const totalH = (text.length - 1) * lineH * 1.15;
        const startY = y + (h / 2) - (totalH / 2) + (fontSize / 3.5);
        doc.text(text, textX, startY, { align, lineHeightFactor: 1.15 });
    } else {
        doc.text(String(text), textX, y + (h / 2) + (fontSize / 3.5), { align, maxWidth: w - 4 });
    }
}

// 헬퍼: 통화 포맷
function _fmtPdf(val) {
    const num = Number(val) || 0;
    if (PDF_LANG === 'ja' || PDF_LANG === 'jp') return '¥' + Math.floor(num).toLocaleString();
    if (PDF_LANG === 'us' || PDF_LANG === 'en') return '$' + Math.round(num).toLocaleString();
    return num.toLocaleString();
}

// 폰트 로드
async function _loadFont(doc) {
    if (!_pdfFontCache) {
        try {
            const langMap = { 'kr': 'KR', 'jp': 'JA', 'ja': 'JA', 'us': 'EN', 'en': 'EN', 'zh': 'ZH', 'cn': 'ZH', 'ar': 'AR', 'es': 'ES' };
            const dbLang = langMap[PDF_LANG] || 'KR';
            const { data } = await sb.from('site_fonts').select('file_url').eq('site_code', dbLang).order('id', { ascending: true }).limit(1);
            const url = (data && data[0]?.file_url) || PDF_FONT.url;
            const res = await fetch(url, { mode: 'cors' });
            if (res.ok) _pdfFontCache = await res.arrayBuffer();
        } catch (e) {
            try { const r = await fetch(PDF_FONT_CONFIG['kr'].url); if (r.ok) _pdfFontCache = await r.arrayBuffer(); } catch (err) { }
        }
    }
    if (_pdfFontCache) {
        const bytes = new Uint8Array(_pdfFontCache);
        let binary = ''; for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
        const fontData = window.btoa(binary);
        if (!doc.existsFileInVFS(PDF_FONT_NAME + ".ttf")) {
            doc.addFileToVFS(PDF_FONT_NAME + ".ttf", fontData);
            doc.addFont(PDF_FONT_NAME + ".ttf", PDF_FONT_NAME, "normal");
            doc.addFont(PDF_FONT_NAME + ".ttf", PDF_FONT_NAME, "bold");
        }
        doc.setFont(PDF_FONT_NAME);
    }
}

// 이미지 → DataURL 변환
function _imgToDataUrl(url) {
    return new Promise(resolve => {
        if (!url) return resolve(null);
        const timeout = setTimeout(() => resolve(null), 10000);
        const img = new Image(); img.crossOrigin = "Anonymous"; img.src = url;
        img.onload = () => {
            clearTimeout(timeout);
            let w = img.width, h = img.height;
            const MAX = 1200;
            if (w > MAX || h > MAX) { if (w > h) { h = Math.round((h * MAX) / w); w = MAX; } else { w = Math.round((w * MAX) / h); h = MAX; } }
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            try { resolve(c.toDataURL('image/jpeg', 0.7)); } catch (e) { resolve(null); }
        };
        img.onerror = () => { clearTimeout(timeout); resolve(null); };
    });
}

// ============ 공통 문서 생성 (견적서/영수증/거래명세서) ============
// 2026-06-13: 명함 옵션 + 디자인 의뢰 — PDF 공통 라벨/계산 helper
const _BIZ_TIER_LBL_PDF = { general: '일반', premium: '프리미엄' };
const _BIZ_SIDE_LBL_PDF = { single: '단면', double: '양면' };
const _BIZ_PAPER_LBL_PDF = { nuvegi240: '누브지 240g', whirale230: '휘라레리넨 230g', stardream240: '스타드림 240g', rendez240: '랑데뷰내추럴 240g', concept270: '컨셉 270g', popset250: '팝셋 250g', yupoblue250: '유포지블루 250g', scot220: '스코틀랜드 백색 220g', montblanc240: '몽블랑 백색 240g', arte310: '아르떼 울트라 화이트 310g' };
const _BIZ_FOIL_LBL_PDF = { gold_matte: '무광 금박', gold_gloss: '유광 금박', silver_gloss: '먹박', black_matte: '흑박', red_foil: '적박', blue_foil: '청박', holo_foil: '홀로그램박' };
const _BIZ_FOIL_PRICE = { gold_matte: 10000, gold_gloss: 10000, silver_gloss: 10000, black_matte: 10000, red_foil: 10000, blue_foil: 10000, holo_foil: 10000 };
const _BIZ_FIN_LBL_PDF = { hyungap: '형압', embossing: '엠보싱', mising: '미싱', oshi: '오시', taegong: '타공', gwidori: '귀도리(모서리 둥글게)' };
const _BIZ_FIN_PRICE = { hyungap: 20000, embossing: 20000, mising: 5000, oshi: 10000, taegong: 5000, gwidori: 3000 };

function _bizCardOptionLines(item) {
    if (!item) return [];
    const bc = item.bizCard || null;
    const isBc = !!(bc || item._isBizCard || (item.product && item.product.code && /^pp_bc/i.test(item.product.code)));
    if (!isBc) return [];
    const lines = [];
    if (bc) {
        if (bc.tier) lines.push({ label: '등급: ' + (_BIZ_TIER_LBL_PDF[bc.tier] || bc.tier), unitPrice: 0, qty: 1, total: 0 });
        if (bc.side) lines.push({ label: '인쇄: ' + (_BIZ_SIDE_LBL_PDF[bc.side] || bc.side), unitPrice: 0, qty: 1, total: 0 });
        if (bc.paper) lines.push({ label: '용지: ' + (_BIZ_PAPER_LBL_PDF[bc.paper] || bc.paper), unitPrice: 0, qty: 1, total: 0 });
        // 각 단위 환산
        let bcQ = item.qty || 1;
        if (bcQ >= 200 && bcQ % 200 === 0) bcQ = bcQ / 200;
        if (bcQ < 1) bcQ = 1;
        if (bc.foil) {
            const fp = _BIZ_FOIL_PRICE[bc.foil] || 0;
            lines.push({ label: '✨ 박: ' + (_BIZ_FOIL_LBL_PDF[bc.foil] || bc.foil), unitPrice: fp, qty: bcQ, total: fp * bcQ });
        }
        if (bc.finishes) {
            Object.keys(bc.finishes).forEach(k => {
                if (!bc.finishes[k]) return;
                const fp = _BIZ_FIN_PRICE[k] || 0;
                lines.push({ label: '🛠️ 후가공: ' + (_BIZ_FIN_LBL_PDF[k] || k), unitPrice: fp, qty: bcQ, total: fp * bcQ });
            });
        }
    }
    return lines;
}

function _designRequestLines(item) {
    if (!item || !item.designRequest || !item.designRequest.total) return [];
    const dr = item.designRequest;
    const isBc = !!(item.bizCard || item._isBizCard || (item.product && item.product.code && /^pp_bc/i.test(item.product.code)));
    if (isBc) {
        const side = (dr.biz_side) || (item.bizCard && item.bizCard.side) || 'single';
        const mult = (side === 'double') ? 2 : 1;
        let bcQ = item.qty || 1;
        if (bcQ >= 200 && bcQ % 200 === 0) bcQ = bcQ / 200;
        if (bcQ < 1) bcQ = 1;
        const newFee = 15000 * mult;
        const textFee = 5000 * mult;
        const textMods = Math.max(0, bcQ - 1);
        const lines = [];
        const sideTxt = (mult === 2) ? ' (양면 ×2)' : '';
        lines.push({ label: '✏️ 디자인 신규 의뢰' + sideTxt, unitPrice: newFee, qty: 1, total: newFee });
        if (textMods > 0) {
            lines.push({ label: '✏️ 문구 수정 (같은 디자인 다른 이름·전화번호)', unitPrice: textFee, qty: textMods, total: textFee * textMods });
        }
        return lines;
    }
    return [{ label: '✏️ 디자인 의뢰비', unitPrice: dr.unit_price || dr.total, qty: dr.qty || 1, total: dr.total }];
}

async function _genCommonDoc(doc, title, orderInfo, cartItems, discountAmt, usedMileage, paidTotalAmount = 0) {
    doc.setFontSize(26);
    _dt(doc, title, 105, 22, { align: 'center', weight: 'bold' });
    _dl(doc, 15, 28, 195, 28, "#000000", 0.5);

    const topY = 35, leftX = 15;
    doc.setFontSize(10);
    _dt(doc, PTXT.recipient, leftX, topY);
    _dt(doc, `${PTXT.name}  ${orderInfo.manager || '-'}`, leftX, topY + 8);
    _dt(doc, `${PTXT.phone}  ${orderInfo.phone || '-'}`, leftX, topY + 14);
    _dt(doc, `${PTXT.address}  ${orderInfo.address || '-'}`, leftX, topY + 20, { maxWidth: 85 });

    const boxX = 105, boxY = 32, cellH = 7, labelW = 20, valW = 70;
    const pL = PTXT.provider_labels, pV = PTXT.provider_values;
    for (let i = 0; i < pL.length; i++) {
        _dc(doc, boxX, boxY + (i * cellH), labelW, cellH, pL[i], 'center', 9, true);
        _dc(doc, boxX + labelW, boxY + (i * cellH), valW, cellH, pV[i], 'left', 9, false);
    }

    // 직인
    try {
        const res = await fetch(STAMP_URL); const blob = await res.blob();
        const reader = new FileReader();
        await new Promise(resolve => { reader.onloadend = () => { if (reader.result) doc.addImage(reader.result, 'PNG', boxX + labelW + 45, boxY + cellH + 1, 14, 14); resolve(); }; reader.readAsDataURL(blob); });
    } catch (e) { }

    let y = 85;
    const cols = [10, 50, 40, 20, 30, 30];
    const hdrs = PTXT.headers;
    let curX = 15;
    hdrs.forEach((h, i) => { _dc(doc, curX, y, cols[i], 8, h, 'center', 10, true); curX += cols[i]; });
    y += 8;

    const _cr = window.SITE_CONFIG && window.SITE_CONFIG.CURRENCY_RATE;
    const ADDON = window.ADDON_DB || {};
    let totalAmt = 0, no = 1;

    cartItems.forEach(item => {
        const _p = item.product || {};
        const _sm = item._simple || {};
        const _q = item.qty || 1;
        let pdfName = item.productName || _p.name || item.name || '-';
        // 단가: _simple.unit(정확한 1개 단가) 우선
        let pdfPrice = (typeof _sm.unit === 'number') ? _sm.unit : (_p.price || item.price || 0);
        // 라인 합계: 할인 반영된 _simple.final 우선, 없으면 단가×수량
        let lineTot = (typeof _sm.final === 'number') ? _sm.final : (pdfPrice * _q);

        if (PDF_LANG === 'ja' || PDF_LANG === 'jp') {
            if (_p.name_jp) pdfName = _p.name_jp;
            if (_cr && _cr.JP) { pdfPrice = Math.round(pdfPrice * _cr.JP); lineTot = Math.round(lineTot * _cr.JP); }
        } else if (PDF_LANG === 'us' || PDF_LANG === 'en') {
            if (_p.name_us) pdfName = _p.name_us;
            if (_cr && _cr.US) { pdfPrice = Math.round(pdfPrice * _cr.US * 100) / 100; lineTot = Math.round(lineTot * _cr.US * 100) / 100; }
        }

        // 단가×수량 ≠ 라인합계 면 단가를 합계 기준으로 보정 → 행 내부 일관성 보장
        if (_q > 0 && Math.round((pdfPrice || 0) * _q) !== Math.round(lineTot)) pdfPrice = Math.round(lineTot / _q);
        const pTotal = lineTot;
        totalAmt += pTotal;
        const splitTitle = doc.splitTextToSize(pdfName, cols[1] - 4);
        const rowHeight = Math.max(8, 4 + (splitTitle.length * 5));

        curX = 15;
        _dc(doc, curX, y, cols[0], rowHeight, no++, 'center'); curX += cols[0];
        _dc(doc, curX, y, cols[1], rowHeight, splitTitle, 'left'); curX += cols[1];
        _dc(doc, curX, y, cols[2], rowHeight, PTXT.opt_default, 'left'); curX += cols[2];
        _dc(doc, curX, y, cols[3], rowHeight, String(item.qty || 1), 'center'); curX += cols[3];
        _dc(doc, curX, y, cols[4], rowHeight, _fmtPdf(pdfPrice), 'right'); curX += cols[4];
        _dc(doc, curX, y, cols[5], rowHeight, _fmtPdf(pTotal), 'right');
        y += rowHeight;
        if (y > 260) { doc.addPage(); y = 20; }

        // 옵션
        if (item.selectedAddons) {
            Object.values(item.selectedAddons).forEach(code => {
                const add = ADDON[code];
                const uQty = (item.addonQuantities && item.addonQuantities[code]) || 1;
                let addPrice = add ? (add.price || 0) : 0;
                let addName = add ? (add.display_name || add.name || code) : code.replace(/_/g, ' ');
                if (PDF_LANG === 'ja' || PDF_LANG === 'jp') { if (add && _cr && _cr.JP) addPrice = Math.round(addPrice * _cr.JP); if (add && add.name_jp) addName = add.name_jp; }
                else if (PDF_LANG === 'us' || PDF_LANG === 'en') { if (add && _cr && _cr.US) addPrice = Math.round(addPrice * _cr.US * 100) / 100; if (add && add.name_us) addName = add.name_us; }
                const aTotal = addPrice * uQty; totalAmt += aTotal;
                const splitAddon = doc.splitTextToSize("└ " + addName, cols[1] - 4);
                const addonH = Math.max(8, 4 + (splitAddon.length * 5));
                curX = 15;
                _dc(doc, curX, y, cols[0], addonH, "", 'center'); curX += cols[0];
                _dc(doc, curX, y, cols[1], addonH, splitAddon, 'left', 8); curX += cols[1];
                _dc(doc, curX, y, cols[2], addonH, PTXT.opt_add, 'left', 8); curX += cols[2];
                _dc(doc, curX, y, cols[3], addonH, String(uQty), 'center'); curX += cols[3];
                _dc(doc, curX, y, cols[4], addonH, _fmtPdf(addPrice), 'right'); curX += cols[4];
                _dc(doc, curX, y, cols[5], addonH, _fmtPdf(aTotal), 'right');
                y += addonH;
                if (y > 260) { doc.addPage(); y = 20; }
            });
        }

        // 2026-06-13: 명함 옵션 + 디자인 의뢰 sub-rows
        const _bcLines = _bizCardOptionLines(item);
        const _drLines = _designRequestLines(item);
        const _extras = _bcLines.concat(_drLines);
        _extras.forEach(opt => {
            // 가격 0 인 정보성 라인 (등급/인쇄/용지) 도 포함 — 옵션 컬럼에 표시
            if (opt.total > 0) totalAmt += opt.total;
            const splitOpt = doc.splitTextToSize("└ " + opt.label, cols[1] - 4);
            const oH = Math.max(8, 4 + (splitOpt.length * 5));
            curX = 15;
            _dc(doc, curX, y, cols[0], oH, "", 'center'); curX += cols[0];
            _dc(doc, curX, y, cols[1], oH, splitOpt, 'left', 8); curX += cols[1];
            _dc(doc, curX, y, cols[2], oH, opt.total > 0 ? '추가' : '옵션 정보', 'left', 8); curX += cols[2];
            _dc(doc, curX, y, cols[3], oH, opt.qty > 0 ? String(opt.qty) : '-', 'center'); curX += cols[3];
            _dc(doc, curX, y, cols[4], oH, opt.unitPrice > 0 ? _fmtPdf(opt.unitPrice) : '-', 'right'); curX += cols[4];
            _dc(doc, curX, y, cols[5], oH, opt.total > 0 ? _fmtPdf(opt.total) : '-', 'right');
            y += oH;
            if (y > 260) { doc.addPage(); y = 20; }
        });
    });

    y += 5;
    // ★ 실제 결제 금액(DB)이 있으면 그것을 최종 금액으로 사용 (재계산 오차 방지)
    const recalcFinal = totalAmt - (discountAmt || 0) - (usedMileage || 0);
    const finalAmt = (paidTotalAmount > 0) ? paidTotalAmount : recalcFinal;
    const vat = Math.floor(finalAmt / 11);
    const supply = finalAmt - vat;

    const sX = 105;
    _dt(doc, PTXT.supply_price, sX, y + 5, { align: 'right' }); _dt(doc, _fmtPdf(supply), 195, y + 5, { align: 'right' }); y += 6;
    _dt(doc, PTXT.vat, sX, y + 5, { align: 'right' }); _dt(doc, _fmtPdf(vat), 195, y + 5, { align: 'right' }); y += 6;
    if (discountAmt > 0) {
        _dt(doc, PTXT.discount, sX, y + 5, { align: 'right' }, "#ff0000"); _dt(doc, "-" + _fmtPdf(discountAmt), 195, y + 5, { align: 'right' }, "#ff0000"); y += 6;
    }
    if (usedMileage > 0) {
        _dt(doc, PTXT.mileage, sX, y + 5, { align: 'right' }, "#ff0000"); _dt(doc, "-" + usedMileage.toLocaleString() + " P", 195, y + 5, { align: 'right' }, "#ff0000"); y += 6;
    }
    y += 2; doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(sX - 20, y, 195, y); y += 8;
    _dt(doc, PTXT.total_amount, sX, y, { align: 'right', weight: 'bold' });
    doc.setFontSize(14); _dt(doc, _fmtPdf(finalAmt), 195, y, { align: 'right', weight: 'bold' }, "#1a237e");

    // 결제 정보 (영수증/명세서만)
    if (title === PTXT.receipt_title || title === PTXT.statement_title) {
        y += 8; doc.setFontSize(10);
        let ml = PTXT.payment_card;
        if (orderInfo.payMethod === 'bank') ml = `${PTXT.payment_bank} (${orderInfo.depositor || ''})`;
        else if (orderInfo.payMethod === 'deposit') ml = PTXT.payment_deposit;
        doc.setTextColor(100, 100, 100);
        _dt(doc, `[${ml}]`, 105, y, { align: 'center' });
        doc.setTextColor(0, 0, 0);
    }

    doc.setFontSize(10); _dt(doc, PTXT.footer_claim, 105, 250, { align: 'center' });
    doc.setFontSize(10); _dt(doc, new Date().toLocaleDateString(), 105, 262, { align: 'center' });
    return doc.output('blob');
}

// ============ 작업지시서 (간소화 - fabric 없이 썸네일 사용) ============
async function _genOrderSheet(doc, orderInfo, cartItems) {
    for (let i = 0; i < cartItems.length; i++) {
        const item = cartItems[i] || {};
        if (i > 0) doc.addPage();

        // 헤더 바
        const [c, m, yk, k] = _hexCMYK("#1a237e");
        doc.setFillColor(c, m, yk, k); doc.rect(0, 0, 210, 20, 'F');
        doc.setTextColor(0, 0, 0, 0); doc.setFontSize(22);
        _dt(doc, PTXT.ordersheet_title, 105, 14, { align: 'center', weight: 'bold' }, "#ffffff");

        // 주문정보 박스
        const startY = 30, boxH = 50;
        doc.setTextColor(0, 0, 0, 1); doc.setDrawColor(0); doc.setLineWidth(0.4);
        doc.rect(15, startY, 180, boxH);
        doc.setFontSize(10);
        let curY = startY + 8;
        _dt(doc, `${PTXT.os_order_no} :  ${orderInfo.id || '-'}`, 20, curY, { weight: 'bold' });
        _dt(doc, `${PTXT.os_date} :  ${new Date(orderInfo.orderDate || Date.now()).toLocaleDateString()}`, 80, curY);
        doc.setDrawColor(200); doc.setLineWidth(0.1); doc.line(20, curY + 3, 130, curY + 3); curY += 8;
        doc.setFontSize(11);
        _dt(doc, `${PTXT.os_customer} :  ${orderInfo.manager || '-'}`, 20, curY); curY += 6;
        _dt(doc, `${PTXT.os_phone} :  ${orderInfo.phone || '-'}`, 20, curY); curY += 6;
        _dt(doc, `${PTXT.os_address} :`, 20, curY); doc.setFontSize(10); _dt(doc, `${orderInfo.address || '-'}`, 45, curY, { maxWidth: 90 }); curY += 10;
        doc.setFontSize(11);
        _dt(doc, `${PTXT.os_request} :`, 20, curY);
        _dt(doc, `${orderInfo.note || PTXT.os_none}`, 45, curY, { maxWidth: 130, weight: 'bold' }, "#1d4ed8");

        // 배송희망일
        let dateStr = PTXT.os_unspecified;
        if (orderInfo.date) {
            const parts = orderInfo.date.split('-');
            dateStr = parts.length === 3 ? `${parts[1]}.${parts[2]}` : orderInfo.date;
        }
        doc.setFontSize(12);
        _dt(doc, PTXT.os_delivery_date, 165, startY + 12, { align: 'center', weight: 'bold' }, "#ff0000");
        doc.setFontSize(42);
        _dt(doc, dateStr, 165, startY + 32, { align: 'center', weight: 'bold' }, "#ff0000");
        doc.setDrawColor(255, 0, 0); doc.setLineWidth(0.5); doc.roundedRect(135, startY + 5, 55, 35, 3, 3);

        // 제작사양 섹션
        const prodY = startY + boxH + 10;
        doc.setFillColor(240, 240, 240); doc.setDrawColor(0); doc.setLineWidth(0.1);
        doc.rect(15, prodY, 180, 10, 'FD');
        doc.setTextColor(0); doc.setFontSize(11);
        _dt(doc, PTXT.os_prod_spec, 20, prodY + 7, { weight: 'bold' });
        _dt(doc, `${PTXT.os_qty_label}: ${item.qty || 1}${PTXT.os_qty_unit}`, 185, prodY + 7, { align: 'right', weight: 'bold' }, "#ff0000");

        const pName = item.productName || (item.product && item.product.name) || item.name || '-';
        const infoY = prodY + 18; doc.setFontSize(16);
        _dt(doc, pName, 20, infoY, { weight: 'bold' });

        doc.setFontSize(11); let optY = infoY + 8;
        const ADDON = window.ADDON_DB || {};
        // 2026-06-13: 명함 옵션 + 디자인 의뢰 → 한국어로 풀 리스트
        const _bcOptLines = _bizCardOptionLines(item);
        const _drOptLines = _designRequestLines(item);
        let _hasAnyOpt = false;
        _bcOptLines.forEach(opt => {
            const txt = opt.total > 0 ? `• ${opt.label} — ${opt.total.toLocaleString()}원` : `• ${opt.label}`;
            _dt(doc, txt, 25, optY); optY += 6;
            _hasAnyOpt = true;
        });
        if (item.selectedAddons && Object.keys(item.selectedAddons).length > 0) {
            Object.values(item.selectedAddons).forEach(code => {
                const add = ADDON[code]; if (!add) return;
                const qty = (item.addonQuantities && item.addonQuantities[code]) || 1;
                _dt(doc, `• ${add.display_name || add.name || code} (x${qty})`, 25, optY); optY += 6;
                _hasAnyOpt = true;
            });
        }
        _drOptLines.forEach(opt => {
            _dt(doc, `• ${opt.label} ${opt.qty > 1 ? '× ' + opt.qty + '건 ' : ''}— ${opt.total.toLocaleString()}원`, 25, optY, { weight: 'bold' }, '#15803d'); optY += 6;
            _hasAnyOpt = true;
        });
        if (!_hasAnyOpt) {
            _dt(doc, "• " + PTXT.opt_default, 25, optY); optY += 6;
        }
        // 고객 요청사항 (itemNote) 자체 라인
        if (item.itemNote && item.itemNote.trim()) {
            optY += 2;
            _dt(doc, '📝 고객 요청: ' + item.itemNote, 25, optY, { maxWidth: 165 }, '#7c3aed'); optY += 10;
        }

        // 이미지 영역 (썸네일 사용)
        const imgBoxY = optY + 5, footerY = 255, imgBoxH = footerY - imgBoxY - 5;
        doc.setDrawColor(0); doc.setLineWidth(0.2); doc.rect(15, imgBoxY, 180, imgBoxH);
        _dt(doc, `< ${PTXT.os_design_preview} >`, 105, imgBoxY - 2, { align: 'center' });

        const thumbUrl = item.thumb || (item.product && item.product.img) || null;
        let imgData = null;
        if (thumbUrl) imgData = await _imgToDataUrl(thumbUrl);
        if (imgData) {
            try {
                let fmt = 'PNG'; if (imgData.startsWith('data:image/jpeg')) fmt = 'JPEG';
                const p = doc.getImageProperties(imgData);
                const innerW = 176, innerH = imgBoxH - 4;
                let w = innerW, h = (p.height * w) / p.width;
                if (h > innerH) { h = innerH; w = (p.width * h) / p.height; }
                doc.addImage(imgData, fmt, 105 - (w / 2), imgBoxY + (imgBoxH / 2) - (h / 2), w, h);
            } catch (e) { }
        } else {
            _dt(doc, PTXT.os_no_image, 105, imgBoxY + (imgBoxH / 2), { align: 'center' });
        }

        // 서명란
        const signW = 180, signH = 25;
        doc.setDrawColor(0); doc.setLineWidth(0.1); doc.rect(15, footerY, signW, signH);
        const colW = signW / 3;
        doc.line(15, footerY + 8, 15 + signW, footerY + 8);
        doc.line(15 + colW, footerY, 15 + colW, footerY + signH);
        doc.line(15 + colW * 2, footerY, 15 + colW * 2, footerY + signH);
        doc.setFontSize(10);
        _dt(doc, PTXT.staff_make, 15 + colW / 2, footerY + 5.5, { align: 'center' });
        _dt(doc, PTXT.staff_check, 15 + colW * 1.5, footerY + 5.5, { align: 'center' });
        _dt(doc, PTXT.staff_ship, 15 + colW * 2.5, footerY + 5.5, { align: 'center' });
        doc.setFontSize(8); _dt(doc, "Generated by Chameleon Printing System", 105, 292, { align: 'center' }, "#888888");
    }
    return doc.output('blob');
}

// ============ 카드매출전표 (Toss/Stripe) 열기 — 2026-05-31 / v699 ============
// 사용자 요청: 인터넷 사이트들처럼 결제사 제공 매출전표 그대로 끌어와 열기.
// supabase edge fn `get-toss-receipt` (KR Toss) / `get-stripe-receipt` (해외 Stripe).
//
// 결제 미완료 (임시작성/결제실패) 주문은 paymentKey 가 없거나 invalid 라
// API 가 거절함. _hasXxxReceipt 로 사전 체크해서 버튼 자체를 숨김.
//
// v699: payment_method 로 Toss vs Stripe 구분 — 'Stripe' 포함 시 Stripe, 그 외 Toss.
//   verify-stripe-payment.ts 가 결제 완료 시 toss_payment_key 에 session_id (cs_...) 저장하고
//   payment_method='Stripe Card' 로 마킹함.
function _isStripeOrder(o) {
    if (!o) return false;
    const pm = String(o.payment_method || '').toLowerCase();
    if (pm.includes('stripe')) return true;
    // 폴백: toss_payment_key 가 cs_ 로 시작하면 Stripe
    const k = String(o.toss_payment_key || o.payment_key || '');
    if (k.startsWith('cs_')) return true;
    return false;
}
window._hasTossReceipt = function (o) {
    if (!o) return false;
    if (_isStripeOrder(o)) return false;  // v699: Stripe 주문은 Toss 헬퍼에서 제외
    if (!(o.toss_payment_key || o.payment_key)) return false;
    // 결제완료 상태만 — 임시작성/결제대기/결제실패/취소 등은 매출전표 없음
    const ps = String(o.payment_status || '').trim();
    return ps === '결제완료';
};
// v699: Stripe 매출전표 존재 여부
window._hasStripeReceipt = function (o) {
    if (!o) return false;
    if (!_isStripeOrder(o)) return false;
    if (!(o.toss_payment_key || o.payment_key)) return false;
    const ps = String(o.payment_status || '').trim();
    return ps === '결제완료';
};
// v699: 통합 - 결제사 무관하게 카드매출전표 가능 여부
window._hasCardReceipt = function (o) {
    return window._hasTossReceipt(o) || window._hasStripeReceipt(o);
};
// v699: 통합 라우터 - Toss/Stripe 자동 분기
window.openCardReceipt = function (orderId) {
    const order = window.myOrdersData?.find(o => String(o.id) === String(orderId));
    if (!order) { showToast('Order not found', 'error'); return; }
    if (_isStripeOrder(order)) return window.openStripeReceipt(orderId);
    return window.openTossReceipt(orderId);
};
window.openTossReceipt = async function (orderId) {
    const order = window.myOrdersData?.find(o => String(o.id) === String(orderId));
    if (!order) { showToast('Order not found', 'error'); return; }
    document.querySelectorAll('.doc-dropdown').forEach(d => d.style.display = 'none');

    const paymentKey = order.toss_payment_key || order.payment_key;
    if (!paymentKey) {
        showToast('카드결제 정보가 없습니다 (계좌이체/현금 결제는 매출전표 없음)', 'error');
        return;
    }
    if (!window._hasTossReceipt(order)) {
        showToast('결제완료 상태가 아닙니다 (' + (order.payment_status || '상태 미확인') + ')', 'error');
        return;
    }
    showToast('매출전표 조회 중...', 'info');
    try {
        const sb = window.sb || window._supabase;
        const { data, error } = await sb.functions.invoke('get-toss-receipt', {
            body: { paymentKey }
        });
        // 2026-05-31: supabase-js 가 non-2xx 응답을 generic FunctionsHttpError 로 감싸서
        // 진짜 Toss 에러 메시지가 가려짐. error.context.json() 으로 body 파싱 시도.
        if (error) {
            let detail = error.message || String(error);
            try {
                const ctx = error.context;
                if (ctx && typeof ctx.json === 'function') {
                    const body = await ctx.json();
                    if (body?.error) detail = body.error;
                }
            } catch (_) { /* 파싱 실패 시 generic 메시지 유지 */ }
            showToast('조회 실패: ' + detail, 'error');
            return;
        }
        if (!data || !data.url) { showToast(data?.error || '매출전표 URL 없음', 'error'); return; }
        window.open(data.url, '_blank', 'noopener');
    } catch (e) {
        console.error('[openTossReceipt] error:', e);
        showToast('매출전표 조회 중 오류: ' + (e?.message || e), 'error');
    }
};

// v699: Stripe 카드매출전표 열기 (해외 결제) — get-stripe-receipt edge fn 호출
window.openStripeReceipt = async function (orderId) {
    const order = window.myOrdersData?.find(o => String(o.id) === String(orderId));
    if (!order) { showToast('Order not found', 'error'); return; }
    document.querySelectorAll('.doc-dropdown').forEach(d => d.style.display = 'none');

    const sessionId = order.toss_payment_key || order.payment_key;  // Stripe 도 toss_payment_key 컬럼에 저장됨
    if (!sessionId) {
        showToast('Card payment not found', 'error');
        return;
    }
    if (!window._hasStripeReceipt(order)) {
        showToast('Not a completed Stripe payment', 'error');
        return;
    }
    const loadingMsg = (window.SITE_LANG === 'ja') ? 'カード明細を取得中...'
                    : (window.SITE_LANG === 'kr' || !window.SITE_LANG) ? '카드매출전표 조회 중...'
                    : 'Fetching card receipt...';
    showToast(loadingMsg, 'info');
    try {
        const sb = window.sb || window._supabase;
        const { data, error } = await sb.functions.invoke('get-stripe-receipt', {
            body: { sessionId }
        });
        if (error) {
            let detail = error.message || String(error);
            try {
                const ctx = error.context;
                if (ctx && typeof ctx.json === 'function') {
                    const body = await ctx.json();
                    if (body?.error) detail = body.error;
                }
            } catch(_) {}
            showToast('Receipt lookup failed: ' + detail, 'error');
            return;
        }
        if (!data || !data.url) { showToast(data?.error || 'Receipt URL not available', 'error'); return; }
        window.open(data.url, '_blank', 'noopener');
    } catch (e) {
        console.error('[openStripeReceipt] error:', e);
        showToast('Receipt lookup error: ' + (e?.message || e), 'error');
    }
};

// ============ 메인: 서류 다운로드 함수 ============
window.downloadOrderDoc = async function (orderId, docType) {
    const order = window.myOrdersData?.find(o => String(o.id) === String(orderId));
    if (!order) { showToast('Order not found', 'error'); return; }

    // 닫기
    document.querySelectorAll('.doc-dropdown').forEach(d => d.style.display = 'none');

    // 1. 저장된 파일 먼저 찾기 (견적서/작업지시서)
    if (docType === 'quotation' || docType === 'order_sheet') {
        const files = order.files || [];
        const found = files.find(f => f.type === docType || f.name === (docType === 'quotation' ? 'quotation.pdf' : 'order_sheet.pdf') || f.name === (docType === 'quotation' ? '견적서.pdf' : '작업지시서.pdf'));
        if (found && found.url) { window.open(found.url, '_blank'); return; }
        // ★ 챗봇 견적서 URL이 admin_note에 저장되어 있으면 사용
        if (docType === 'quotation' && order.admin_note) {
            const _m = order.admin_note.match(/\[견적서\]\s*(https?:\/\/[^\s]+)/);
            if (_m && _m[1]) { window.open(_m[1], '_blank'); return; }
        }
    }

    // 2. jsPDF 확인
    if (!window.jspdf) { showToast('PDF library not loaded. Please refresh and try again.', 'error'); return; }

    // ★ ADDON_DB가 비어있으면 DB에서 로드
    if (!window.ADDON_DB || Object.keys(window.ADDON_DB).length === 0) {
        try {
            const _sb = window.sb || (window.supabase && window.supabase.createClient ? null : null);
            if (_sb) {
                const { data: _addons } = await _sb.from('admin_addons').select('code,name,name_jp,name_us,price,price_jp,price_us,category_code');
                if (_addons) { window.ADDON_DB = {}; _addons.forEach(a => { window.ADDON_DB[a.code] = { ...a, display_name: a.name }; }); }
            }
        } catch(e) { console.warn('ADDON_DB load failed:', e); }
    }

    // 3. 주문 데이터 변환
    let items = [];
    try { items = (typeof order.items === 'string') ? JSON.parse(order.items) : (order.items || []); } catch (e) { }

    const pmLower = (order.payment_method || '').toLowerCase();
    const orderInfo = {
        id: order.id,
        manager: order.manager_name || '',
        phone: order.phone || '',
        address: order.address || '',
        note: order.request_note || '',
        date: order.delivery_target_date || '',
        orderDate: order.created_at,
        payMethod: (pmLower.includes('카드') || pmLower.includes('card') || pmLower.includes('stripe')) ? 'card'
            : pmLower.includes('무통장') ? 'bank'
                : pmLower.includes('예치금') ? 'deposit' : 'card',
        depositor: order.depositor_name || ''
    };

    // 4. PDF 생성
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    await _loadFont(doc);

    let blob;
    const titleMap = { quotation: PTXT.quote_title, receipt: PTXT.receipt_title, statement: PTXT.statement_title };

    if (docType === 'order_sheet') {
        blob = await _genOrderSheet(doc, orderInfo, items);
    } else {
        const title = titleMap[docType] || PTXT.quote_title;
        blob = await _genCommonDoc(doc, title, orderInfo, items, order.discount_amount || 0, 0, order.total_amount || 0);
    }

    if (!blob) { showToast('PDF generation failed', 'error'); return; }

    // 5. 다운로드
    const nameMap = { quotation: 'Quotation', receipt: 'Receipt', statement: 'Invoice', order_sheet: 'WorkOrder' };
    const fileName = `${nameMap[docType] || 'Document'}_${orderId}.pdf`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
};

// ========= 2026-12-05: 리셀러/가맹 카드매출 정산·출금 =========
let _frPayoutState = { avail: 0, method: 'cash' };
function _frWon(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
async function loadFrPayout() {
    if (!currentUser) return;
    const card = document.getElementById('frPayoutCard');
    if (!card) return;
    let st = null;
    try { const { data } = await sb.rpc('fr_payout_status'); st = data; } catch (e) { console.warn('[fr_payout_status]', e); return; }
    if (!st || !st.is_franchise) { card.style.display = 'none'; return; }
    _frPayoutState.avail = Number(st.available) || 0;
    card.style.display = '';
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('frPayoutAvail', _frWon(st.available));
    set('frPayoutGross', _frWon(st.card_eligible));
    set('frPayoutSettled', _frWon(st.settled));
    // 내역
    try {
        const { data: rows } = await sb.from('franchise_payouts').select('created_at,method,gross_amount,fee_pct,net_amount,status').order('created_at', { ascending: false }).limit(5);
        const box = document.getElementById('frPayoutHistory');
        if (box && rows && rows.length) {
            const smap = { pending: '승인대기', paid: '완료', rejected: '반려' };
            const mmap = { cash: '현금출금', credit: '포인트전환' };
            box.innerHTML = '<div style="font-weight:700; margin-bottom:6px; color:#a5b4fc;">최근 정산 내역</div>'
                + rows.map(r => '<div style="display:flex; justify-content:space-between; padding:3px 0;"><span>' + (mmap[r.method] || r.method) + ' · ' + _frWon(r.net_amount) + '원</span><span style="opacity:0.8;">' + (smap[r.status] || r.status) + '</span></div>').join('');
        } else if (box) { box.innerHTML = ''; }
    } catch (e) {}
}
window.openFrPayout = function (method) {
    _frPayoutState.method = method;
    const $ = (id) => document.getElementById(id);
    if ($('frPmTitle')) $('frPmTitle').textContent = method === 'cash' ? '💳 현금 출금 신청' : '🪙 포인트 전환';
    if ($('frPmNotice')) $('frPmNotice').innerHTML = method === 'cash'
        ? '카드매출을 현금으로 출금합니다. 공제 <b>15%</b> 후 입금됩니다. (본사 승인 후 지급)'
        : '카드매출을 사이트 포인트로 전환합니다. 공제 <b>8%</b> 후 <b>즉시</b> 적립됩니다.';
    if ($('frPmFeePct')) $('frPmFeePct').textContent = method === 'cash' ? '15' : '8';
    if ($('frPmNetLabel')) $('frPmNetLabel').textContent = method === 'cash' ? '실수령액' : '적립 포인트';
    if ($('frPmSubmit')) $('frPmSubmit').textContent = method === 'cash' ? '출금 신청' : '포인트 전환';
    if ($('frPmBankFields')) $('frPmBankFields').style.display = method === 'cash' ? '' : 'none';
    if ($('frPmAvail')) $('frPmAvail').textContent = _frWon(_frPayoutState.avail);
    if ($('frPmGross')) $('frPmGross').value = '';
    if ($('frPmPreviewBox')) $('frPmPreviewBox').style.display = 'none';
    const m = $('frPayoutModal'); if (m) m.style.display = 'flex';
};
window.closeFrPayout = function () { const m = document.getElementById('frPayoutModal'); if (m) m.style.display = 'none'; };
window._frPmPreview = function () {
    const g = Math.floor(Number(document.getElementById('frPmGross').value) || 0);
    const pct = _frPayoutState.method === 'cash' ? 0.15 : 0.08;
    const box = document.getElementById('frPmPreviewBox');
    if (g >= 10000) {
        const fee = Math.ceil(g * pct), net = g - fee;
        document.getElementById('frPmFee').textContent = _frWon(fee);
        document.getElementById('frPmNet').textContent = _frWon(net);
        if (box) box.style.display = '';
    } else if (box) { box.style.display = 'none'; }
};
window.submitFrPayout = async function () {
    const btn = document.getElementById('frPmSubmit');
    const g = Math.floor(Number(document.getElementById('frPmGross').value) || 0);
    if (g < 10000) { showToast('최소 10,000원 이상 입력해주세요.', 'warn'); return; }
    if (g > _frPayoutState.avail) { showToast('정산 가능액을 초과했습니다.', 'warn'); return; }
    const method = _frPayoutState.method;
    const val = (id) => (document.getElementById(id) || {}).value || '';
    if (method === 'cash') {
        if (!val('frPmBank').trim() || !val('frPmAccount').trim() || !val('frPmHolder').trim()) { showToast('은행·계좌·예금주를 입력해주세요.', 'warn'); return; }
    } else {
        if (!confirm('카드매출 ' + _frWon(g) + '원을 8% 공제 후 포인트로 전환합니다. 전환하시겠습니까?')) return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '처리 중...'; }
    try {
        const { data, error } = await sb.rpc('fr_payout_request', {
            p_gross: g, p_method: method,
            p_bank_name: val('frPmBank') || null, p_account: val('frPmAccount') || null,
            p_holder: val('frPmHolder') || null, p_rrn: val('frPmRrn') || null, p_phone: val('frPmPhone') || null
        });
        if (error) throw error;
        if (!data || data.ok === false) { showToast((data && data.error) || '처리 실패', 'error'); if (btn) { btn.disabled = false; btn.textContent = method === 'cash' ? '출금 신청' : '포인트 전환'; } return; }
        window.closeFrPayout();
        if (method === 'credit') showToast('포인트 ' + _frWon(data.net) + 'P가 적립되었습니다! 🪙', 'success');
        else showToast('출금 신청이 접수되었습니다. 승인 후 ' + _frWon(data.net) + '원이 입금됩니다.', 'success');
        await loadFrPayout();
        try { await loadWalletLogs(); } catch (e) {}
    } catch (e) {
        console.error('[submitFrPayout]', e);
        showToast('오류: ' + (e.message || e), 'error');
    } finally { if (btn) { btn.disabled = false; btn.textContent = method === 'cash' ? '출금 신청' : '포인트 전환'; } }
};
