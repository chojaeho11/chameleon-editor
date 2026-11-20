import { sb } from "./global_config.js?v=435";
import { showLoading } from "./global_common.js?v=437";

// 2026-06-22 v695: 현장 매니저 목록 — chatbot_knowledge category='_managers' 에서 동적 로드.
//   하드코딩된 ['은미','성희','지숙','연두'] 제거 → 새 매니저는 직원관리(admin_staff) + 챗봇등록(chatbot_knowledge)
//   에 추가하면 자동으로 주문관리 드롭다운/필터에 노출. 휴가(is_active=false)는 제외.
//   메모리(45일전): 기존엔 5개 파일 35곳 하드코딩이었음 → 이 모듈은 dynamic 화 완료.
let _fieldMgrCache = null;
let _fieldMgrPromise = null;
async function getFieldManagerNames() {
    if (_fieldMgrCache) return _fieldMgrCache;
    if (_fieldMgrPromise) return await _fieldMgrPromise;
    _fieldMgrPromise = (async () => {
        try {
            const { data } = await sb.from('chatbot_knowledge')
                .select('question, is_active')
                .eq('category', '_managers')
                .eq('is_active', true);
            // question = 풀네임 ("이윤희"), 이름 fragment 매칭은 마지막 2글자 사용 (예: 윤희)
            //   메모리 가이드: 마지막 2글자가 last-name fragment.
            _fieldMgrCache = (data || []).map(r => {
                const n = String(r.question || '').trim();
                return n.length >= 2 ? n.slice(-2) : n;
            }).filter(Boolean);
            return _fieldMgrCache;
        } catch (e) {
            console.warn('[FIELD_MANAGERS] dynamic load failed, fallback:', e);
            _fieldMgrCache = ['은미', '성희', '지숙', '연두'];  // 폴백
            return _fieldMgrCache;
        }
    })();
    return await _fieldMgrPromise;
}

// [권한] 특수 관리자 (주문취소 복구 + 매니저 변경 허용)
const _PRIV_EMAILS = ['doubleu202201@gmail.com', 'korea900as@gmail.com', 'seonyul661@gmail.com'];
let _isPrivileged = false;
(async () => {
    try {
        const { data: { session } } = await sb.auth.getSession();
        const email = (session?.user?.email || '').toLowerCase();
        _isPrivileged = _PRIV_EMAILS.includes(email);
        if (_isPrivileged) {
            window._isPrivilegedAdmin = true;
            console.log('[privileged] admin override enabled for', email);
        }
    } catch(e) {}
})();
window.isPrivilegedAdmin = () => _isPrivileged;

// 2026-05-15: 주문 내역 칼럼 라벨 — 패브릭/허니콤/종이매대 등 카테고리 + 상품명 보강.
//   기존엔 i.productName (camelCase) 만 봤는데 simple_order 가 product_name (snake_case) 로
//   저장해서 항상 빈값 → '상품 (10)' 만 표시되던 버그. 카테고리 prefix 도 추가해 한눈에 식별 가능.
function _omItemLabel(it) {
    if (!it) return '상품';
    // 1) 다양한 이름 필드 — productName / product_name / product.name 모두 인식
    var name = it.productName || it.product_name ||
               (it.product && (it.product.name || it.product.name_kr)) ||
               it.title || '';
    name = (name || '').toString().trim();
    // 2) 카테고리 자동 감지 (prefix)
    var code = ((it.product && it.product.code) || it.product_code || it.code || '').toString().toLowerCase();
    var cat  = ((it.product && it.product.category) || it.product_category || it.category || '').toString().toLowerCase();
    var src  = (it.source || it.__source || '').toString().toLowerCase();
    var isFabric = src === 'cotton-print' || !!it.fabricCode || it.orderWcm != null || !!it.fabric;
    var prefix = '';
    if (isFabric) prefix = '🧵 패브릭';
    else if (code.indexOf('hb_dw') === 0 || cat === 'hb_display_wall' || /가벽/.test(name)) prefix = '🧱 허니콤 가벽';
    else if (code.indexOf('hb_rb') === 0 || code.indexOf('hb_raw') === 0 || /원판|raw\s*board/i.test(name)) prefix = '📋 허니콤보드 원판';
    else if (code.indexOf('hb_bx') === 0 || /허니콤\s*박스|honeycomb\s*box/i.test(name)) prefix = '📦 허니콤 박스';
    else if (code.indexOf('hb_ss') === 0 || code.indexOf('hb_point') === 0 || /등신대|standee/i.test(name)) prefix = '🧍 등신대';
    else if (code.indexOf('hb_') === 0 || /허니콤|honeycomb/i.test(name)) prefix = '🟫 허니콤보드';
    else if (code.indexOf('pd_') === 0 || cat === 'paper_display' || /종이매대|paper\s*display/i.test(name)) prefix = '🗂 종이매대';
    else if (/배너|banner/i.test(name)) prefix = '🚩 배너';
    else if (/현수막|placard/i.test(name)) prefix = '🪧 현수막';
    else if (/아크릴|acrylic/i.test(name)) prefix = '💎 아크릴';
    else if (/포맥스|foamex|폼\s*보드|foam\s*board/i.test(name)) prefix = '🪟 폼/포맥스';
    else if (/티셔츠|tshirt|t-shirt/i.test(name)) prefix = '👕 티셔츠';
    else if (/매니저\s*견적|manager\s*quote/i.test(name) || it.type === 'manager_quote') prefix = '💼 매니저견적';
    // 2026-06-10: 디자인 마켓 의뢰비 (design-pay.html 가 생성한 주문) 감지
    else if (it.design_bid_id || it.design_request_id || it.category === 'design_fee' ||
             (it.product && it.product.category === 'design_fee') ||
             (code && code.indexOf('design_fee') === 0) ||
             /디자인비|디자인\s*의뢰\s*결제|design\s*fee|デザイン\s*料/i.test(name)) {
        prefix = '🎨 디자인 의뢰비';
        // name 에 "디자인 의뢰 결제 — " prefix 가 박혀 있으면 제거 (중복 노출 방지)
        name = name.replace(/^\s*\[?디자인비\]?\s*/, '')
                   .replace(/^\s*디자인\s*의뢰\s*결제\s*[—\-:]\s*/, '')
                   .replace(/^\s*\[?Design Fee\]?\s*/i, '')
                   .replace(/^\s*\[?デザイン料\]?\s*/, '').trim();
    }
    // 3) 라벨 조합 — 이름 있으면 prefix · name, 없으면 prefix 만, 둘 다 없으면 '상품'
    if (prefix && name) return prefix + ' · ' + name;
    if (prefix) return prefix;
    if (name) return name;
    return '상품';
}
window._omItemLabel = _omItemLabel;

// [추천인] 무통장입금 확인 시 추천인 적립
async function creditReferralBonus(orderId) {
    try {
        const { data: order } = await sb.from('orders').select('request_note, total_amount, manager_name').eq('id', orderId).maybeSingle();
        if (!order || !order.request_note) return;
        const match = order.request_note.match(/##REF:([^:]+):([^#]+)##/);
        if (!match) return;
        const referrerId = match[1];

        // 중복 적립 방지
        const { data: existing } = await sb.from('wallet_logs')
            .select('id').eq('user_id', referrerId)
            .eq('type', 'referral_bonus').ilike('description', `%##${orderId}##%`).maybeSingle();
        if (existing) return;

        const bonusAmount = Math.floor(order.total_amount * 0.05);
        if (bonusAmount <= 0) return;

        const buyerName = order.manager_name || '고객';

        const { data: pf } = await sb.from('profiles').select('deposit').eq('id', referrerId).single();
        const newDeposit = (parseInt(pf?.deposit || 0)) + bonusAmount;
        await sb.from('profiles').update({ deposit: newDeposit }).eq('id', referrerId);
        await sb.from('wallet_logs').insert({
            user_id: referrerId, type: 'referral_bonus',
            amount: bonusAmount, description: `##REFERRAL##${buyerName}##${orderId}##`
        });
        console.log(`[추천인] 적립 완료: ${referrerId} +${bonusAmount}KRW (주문: ${orderId})`);
    } catch (e) {
        console.error('[추천인] 적립 오류:', e);
    }
}

let currentOrderStatus = '전체';
let currentPage = 1;
const itemsPerPage = 10;

// ================================================================
// [새 주문 알림] 30초 폴링 + 알림음
// ================================================================
let _lastKnownOrderId = 0;
let _orderAlertTimer = null;
const ORDER_POLL_INTERVAL = 60000; // 60초

function _playNewOrderSound(customerName) {
    // 딩동~ 알림음 먼저 재생
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        [0, 0.3].forEach((delay, i) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'sine';
            osc.frequency.value = i === 0 ? 830 : 1050;
            gain.gain.setValueAtTime(0.35, audioCtx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + delay + 0.5);
            osc.start(audioCtx.currentTime + delay);
            osc.stop(audioCtx.currentTime + delay + 0.5);
        });
    } catch (e) {
        console.warn('[알림음] 재생 실패:', e);
    }

    // 1초 후 TTS 음성 안내
    setTimeout(() => {
        try {
            const msg = new SpeechSynthesisUtterance(
                `${customerName} 고객님의 새 주문이 도착했습니다.`
            );
            msg.lang = 'ko-KR';
            msg.rate = 1.0;
            msg.pitch = 1.0;
            msg.volume = 1.0;
            speechSynthesis.speak(msg);
        } catch (e) {
            console.warn('[TTS] 음성 재생 실패:', e);
        }
    }, 1000);
}

async function _pollNewOrders() {
    try {
        const { data } = await sb.from('orders')
            .select('id, manager_name, total_amount, status')
            .neq('status', '임시작성')
            .neq('status', '관리자차단')
            .order('id', { ascending: false })
            .limit(1);
        if (!data || !data[0]) return;

        const latestId = data[0].id;
        if (_lastKnownOrderId > 0 && latestId > _lastKnownOrderId) {
            const newCount = latestId - _lastKnownOrderId;
            const order = data[0];
            const name = order.manager_name || '고객';
            const amount = (order.total_amount || 0).toLocaleString();

            console.log(`[새주문] ${newCount}건 감지! 최신: #${order.id} ${name} ${amount}원`);
            _playNewOrderSound(name);
            showToast(`🔔 새 주문 ${newCount}건! #${order.id} ${name} - ${amount}원`, 'success', 6000);

            // 목록 자동 새로고침
            if (window.loadOrders) window.loadOrders();
        }
        _lastKnownOrderId = latestId;
    } catch (e) {
        console.warn('[새주문 폴링] 오류:', e);
    }
}

function _initOrderPolling() {
    // 현재 최신 주문 ID 기록
    sb.from('orders').select('id').neq('status', '임시작성').order('id', { ascending: false }).limit(1).then(({ data }) => {
        if (data && data[0]) {
            _lastKnownOrderId = data[0].id;
            console.log('[새주문 알림] 폴링 시작, 현재 최신 주문:', _lastKnownOrderId);
        }
    });
    _orderAlertTimer = setInterval(_pollNewOrders, ORDER_POLL_INTERVAL);
}

// 페이지 로드 시 폴링 시작
if (document.getElementById('orderListBody')) {
    _initOrderPolling();
}

// ================================================================
// [고객소통 요청] admin_note에 ##CONTACT_REQ## / ##CONTACT_DONE## 마커 사용
// ================================================================
const CONTACT_REQ_MARKER = '##CONTACT_REQ##';
const CONTACT_DONE_MARKER = '##CONTACT_DONE##';
const HIGH_VALUE_THRESHOLD = 1000000; // 100만원 이상 고액주문

function hasContactRequest(adminNote) {
    return adminNote && adminNote.includes(CONTACT_REQ_MARKER);
}
function hasContactDone(adminNote) {
    return adminNote && adminNote.includes(CONTACT_DONE_MARKER);
}
function cleanContactMarkers(note) {
    return (note || '').replace(CONTACT_REQ_MARKER, '').replace(CONTACT_DONE_MARKER, '').trim();
}

window.requestContact = async (orderId) => {
    // 소통요청 모달 생성
    let modal = document.getElementById('contactReqModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'contactReqModal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99999;display:flex;align-items:center;justify-content:center;';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div style="background:#fff;border-radius:16px;padding:24px;width:400px;max-width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                <h3 style="margin:0;font-size:17px;font-weight:800;">📞 소통요청 — 주문 #${orderId}</h3>
                <button onclick="document.getElementById('contactReqModal').style.display='none'" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">&times;</button>
            </div>
            <div style="display:flex;gap:4px;margin-bottom:14px;">
                <button class="crTab active" data-tab="manager" onclick="switchCRTab('manager')" style="flex:1;padding:8px;border:2px solid #7c3aed;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;background:#7c3aed;color:#fff;">매니저 소통요청</button>
                <button class="crTab" data-tab="hq" onclick="switchCRTab('hq')" style="flex:1;padding:8px;border:2px solid #e2e8f0;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;background:#fff;color:#475569;">본사 처리</button>
            </div>
            <div id="crTabManager">
                <div style="font-size:13px;color:#475569;margin-bottom:10px;">담당 매니저에게 고객 소통을 요청합니다.</div>
                <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
                    <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1.5px solid #f59e0b;border-radius:10px;cursor:pointer;background:#fffbeb;" onclick="this.querySelector('input').checked=true">
                        <input type="radio" name="crManager" value="아무나" checked style="accent-color:#f59e0b;"> <b>아무나</b> <span style="font-size:11px;color:#92400e;">(먼저 받는 매니저가 처리)</span>
                    </label>
                    <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;" onclick="this.querySelector('input').checked=true">
                        <input type="radio" name="crManager" value="은미" style="accent-color:#7c3aed;"> <b>은미</b> 매니저
                    </label>
                    <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;" onclick="this.querySelector('input').checked=true">
                        <input type="radio" name="crManager" value="성희" style="accent-color:#7c3aed;"> <b>성희</b> 매니저
                    </label>
                    <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;" onclick="this.querySelector('input').checked=true">
                        <input type="radio" name="crManager" value="지숙" style="accent-color:#7c3aed;"> <b>지숙</b> 매니저
                    </label>
                    <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;" onclick="this.querySelector('input').checked=true">
                        <input type="radio" name="crManager" value="연두" style="accent-color:#7c3aed;"> <b>연두</b> 매니저
                    </label>
                </div>
                <textarea id="crReason" rows="2" placeholder="소통 요청 사유 (선택)" style="width:100%;padding:8px 12px;border:1.5px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;font-family:inherit;resize:vertical;"></textarea>
                <button onclick="submitContactReq('${orderId}','manager')" style="width:100%;margin-top:10px;padding:10px;background:#7c3aed;color:#fff;border:none;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;">매니저에게 소통 요청</button>
            </div>
            <div id="crTabHq" style="display:none;">
                <div style="font-size:13px;color:#475569;margin-bottom:10px;">본사에서 직접 처리합니다.</div>
                <textarea id="crHqNote" rows="2" placeholder="처리 내용 메모 (선택)" style="width:100%;padding:8px 12px;border:1.5px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;font-family:inherit;resize:vertical;"></textarea>
                <button onclick="submitContactReq('${orderId}','hq')" style="width:100%;margin-top:10px;padding:10px;background:#0ea5e9;color:#fff;border:none;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;">본사 직접 처리</button>
            </div>
        </div>
    `;
};

window.switchCRTab = (tab) => {
    document.getElementById('crTabManager').style.display = tab === 'manager' ? '' : 'none';
    document.getElementById('crTabHq').style.display = tab === 'hq' ? '' : 'none';
    document.querySelectorAll('#contactReqModal .crTab').forEach(b => {
        const isActive = b.dataset.tab === tab;
        b.style.background = isActive ? (tab === 'manager' ? '#7c3aed' : '#0ea5e9') : '#fff';
        b.style.color = isActive ? '#fff' : '#475569';
        b.style.borderColor = isActive ? (tab === 'manager' ? '#7c3aed' : '#0ea5e9') : '#e2e8f0';
    });
};

window.submitContactReq = async (orderId, type) => {
    const { data: order } = await sb.from('orders').select('admin_note').eq('id', orderId).single();
    let note = cleanContactMarkers(order?.admin_note);
    const timestamp = new Date().toLocaleString('ko-KR', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' });

    if (type === 'manager') {
        const mgr = document.querySelector('input[name="crManager"]:checked')?.value || '은미';
        const reason = document.getElementById('crReason')?.value?.trim() || '';
        note = CONTACT_REQ_MARKER + `[소통요청 ${timestamp}] ${mgr}매니저 지정${reason ? ' / ' + reason : ''}\n` + note;
    } else {
        const hqNote = document.getElementById('crHqNote')?.value?.trim() || '';
        note = CONTACT_DONE_MARKER + `[본사처리 ${timestamp}]${hqNote ? ' ' + hqNote : ''}\n` + note;
    }

    const { error } = await sb.from('orders').update({ admin_note: note }).eq('id', orderId);
    document.getElementById('contactReqModal').style.display = 'none';
    if (error) { showToast('저장 실패: ' + error.message, 'error'); return; }
    showToast(type === 'manager' ? `매니저 소통요청 완료` : `본사 직접 처리 완료`, 'success');
    loadOrders();
};

window.completeContact = async (orderId) => {
    if (!confirm('고객소통을 완료 처리하시겠습니까?')) return;
    const { data: order } = await sb.from('orders').select('admin_note').eq('id', orderId).single();
    let note = cleanContactMarkers(order?.admin_note);
    const timestamp = new Date().toLocaleString('ko-KR', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' });
    note = CONTACT_DONE_MARKER + `[소통완료 ${timestamp}]\n` + note;
    const { error } = await sb.from('orders').update({ admin_note: note }).eq('id', orderId);
    if (error) { showToast('소통 완료 저장 실패: ' + error.message, 'error'); return; }
    showToast(`주문 #${orderId} 고객소통 완료 처리됨`, 'success');
    loadOrders();
    // 콜백 섹션이 열려있으면 새로고침
    const cbSec = document.getElementById('sec-callback');
    if (cbSec && cbSec.classList.contains('active')) window.loadCallbackList('pending');
};

// [고객소통 요청 리스트] 콜백 섹션용
window.loadCallbackList = async (filter = 'pending') => {
    const tbody = document.getElementById('callbackListBody');
    if (!tbody) return;

    // 필터 버튼 스타일
    ['cbFilterPending', 'cbFilterDone', 'cbFilterHigh'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) { btn.classList.remove('btn-primary'); btn.classList.add('btn-outline'); }
    });
    const activeBtn = document.getElementById(filter === 'pending' ? 'cbFilterPending' : filter === 'done' ? 'cbFilterDone' : 'cbFilterHigh');
    if (activeBtn) { activeBtn.classList.remove('btn-outline'); activeBtn.classList.add('btn-primary'); }

    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px;">로딩 중...</td></tr>';

    try {
        let query = sb.from('orders')
            .select('id, manager_name, phone, total_amount, admin_note, status, created_at')
            .not('status', 'in', '("취소됨","임시작성","관리자차단")')
            .order('created_at', { ascending: false })
            .limit(50);

        if (filter === 'pending') {
            query = query.like('admin_note', '%##CONTACT_REQ##%');
        } else if (filter === 'done') {
            query = query.like('admin_note', '%##CONTACT_DONE##%');
        } else if (filter === 'high') {
            query = query.gte('total_amount', HIGH_VALUE_THRESHOLD);
        }

        const { data, error } = await query;
        if (error) throw error;

        if (!data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#94a3b8;">해당 항목이 없습니다.</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        data.forEach(order => {
            const isReq = hasContactRequest(order.admin_note);
            const isDone = hasContactDone(order.admin_note);
            const isHigh = (order.total_amount || 0) >= HIGH_VALUE_THRESHOLD;
            const memoText = cleanContactMarkers(order.admin_note).replace(/\n/g, '<br>');
            const statusLabel = isReq ? '<span style="color:#ef4444;font-weight:bold;">대기중</span>' : isDone ? '<span style="color:#15803d;font-weight:bold;">완료</span>' : '-';

            let actionHtml = '';
            if (isReq) {
                actionHtml = `<button class="btn btn-sm" style="background:#15803d;color:#fff;font-size:11px;padding:4px 8px;" onclick="completeContact('${order.id}')">완료처리</button>`;
            } else if (!isDone) {
                actionHtml = `<button class="btn btn-outline btn-sm" style="font-size:11px;padding:4px 8px;color:#7c3aed;border-color:#c4b5fd;" onclick="requestContact('${order.id}')">소통요청</button>`;
            } else {
                actionHtml = `<span style="font-size:11px;color:#94a3b8;">처리완료</span>`;
            }

            tbody.innerHTML += `<tr style="${isHigh ? 'background:#fffbeb;' : ''}">
                <td style="font-weight:bold;color:#4f46e5;">${order.id} ${isHigh ? '<span style="font-size:9px;background:linear-gradient(135deg,#f59e0b,#ef4444);color:#fff;padding:1px 4px;border-radius:6px;">💎</span>' : ''}</td>
                <td>${order.manager_name || '-'}</td>
                <td>${order.phone || '-'}</td>
                <td style="text-align:right;font-weight:bold;">${(order.total_amount || 0).toLocaleString()}원</td>
                <td style="font-size:12px;color:#475569;max-width:300px;overflow:hidden;text-overflow:ellipsis;">${memoText || '-'}</td>
                <td style="text-align:center;">${statusLabel}</td>
                <td style="text-align:center;">${actionHtml}</td>
            </tr>`;
        });
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:red;">${e.message}</td></tr>`;
    }
};

// ================================================================
// [자동 다운로드] File System Access API — 소재별 폴더 직접 저장
// ================================================================
let _autoDownloadActive = false;
let _autoDownloadTimer = null;
let _autoDownloadLastChecked = null;
const _autoDownloadedIds = new Set();
const AUTO_DL_INTERVAL = 300000; // 5분
let _materialCache = {};
let _rootDirHandle = null; // File System Access API 루트 폴더 핸들

const MATERIAL_LABELS = {
    honeycomb_10: '허니콤보드 화크 10mm', honeycomb_16: '허니콤보드 화화 16mm',
    fomax_3: '포맥스 3mm', fomax_5: '포맥스 5mm',
    foam_5: '폼보드 5mm', foam_10: '폼보드 10mm',
    banner: '현수막천', print: '인쇄물',
    acrylic_3: '투명아크릴 3mm', acrylic_5: '투명아크릴 5mm',
    pet_fabric: '패트천', ad_other: '기타 광고소재', transparent: '투명용지'
};

let _addonNameCache = {}; // addon code → display name

async function _loadMaterialCache() {
    const { data } = await sb.from('admin_products').select('code, name, material, category').not('code','like','ua_%').limit(500);
    if (data) {
        _materialCache = {};
        // code → material 매핑 + category → material 매핑 (폴백) + name → material 매핑 (코드 없는 주문용)
        data.forEach(p => {
            if (p.material) {
                _materialCache[p.code] = p.material;
                if (p.name) _materialCache['_name_' + p.name] = p.material;
                if (p.category && !_materialCache['_cat_' + p.category]) {
                    _materialCache['_cat_' + p.category] = p.material;
                }
            }
        });
        console.log('[자동다운] 소재 캐시 로드:', Object.keys(_materialCache).length, '건', _materialCache);
    }
    // 옵션명 캐시
    const { data: addons } = await sb.from('admin_addons').select('code, name');
    if (addons) {
        _addonNameCache = {};
        addons.forEach(a => { _addonNameCache[a.code] = a.name; });
    }
}

// 하위 폴더 핸들 가져오기 (없으면 생성)
async function _getSubDir(parent, name) {
    return await parent.getDirectoryHandle(name, { create: true });
}

// ==========================================================================
// PC 자동화용 다운로드 (별도 흐름) — 기존 자동다운/수동다운과 완전 분리
// 폴더 구조:
//   {루트}/{고객명}/
//     {기호}_{이름}_{고객명}_{NN}.{확장자}  ← 디자인 파일들
//     order_info.json                       ← Python 파싱용
//     order_info.txt                        ← 사람 읽기용
// 기호 템플릿: {h}=height/100, {w}=width/100  (예: HW{h} + 2200mm → HW22)
// ==========================================================================
let _pcRootDirHandle = null;
let _symbolCache = {}; // code → { symbol, label }

async function _loadSymbolCache() {
    const { data } = await sb.from('admin_products').select('code, print_symbol, print_label').not('code','like','ua_%').limit(1000);
    if (!data) return;
    _symbolCache = {};
    data.forEach(p => {
        if (p.print_symbol) _symbolCache[p.code] = { symbol: p.print_symbol, label: p.print_label || '' };
    });
    console.log('[PC다운] 기호 캐시:', Object.keys(_symbolCache).length, '개 상품');
}

function _sanitizeFsName(s) {
    if (!s) return 'unknown';
    return String(s)
        .replace(/[\\/:*?"<>|\r\n\t]/g, '_')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 80) || 'unknown';
}

// 기호 템플릿 치환 — {h}=Math.round(height/100), {w}=Math.round(width/100)
function _resolveSymbol(template, item) {
    if (!template) return '';
    const h = Number(item?.height) || 0;
    const w = Number(item?.width) || 0;
    return template
        .replace(/\{h\}/g, String(Math.round(h / 100)))
        .replace(/\{w\}/g, String(Math.round(w / 100)));
}

window.pcAutoDownloadSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast('선택된 주문이 없습니다.', 'warn'); return; }

    if (!_pcRootDirHandle) {
        try {
            _pcRootDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        } catch (e) {
            showToast('PC 자동화용 폴더를 선택해주세요.', 'warn');
            return;
        }
    }

    await _loadSymbolCache();
    // 2026-08-24 (버그#36): 작업지시서 PDF 도 함께 다운받도록 — PDF 생성용 라이브러리/캐시 미리 로드.
    let _pcAddonDB = null;
    try {
        await loadJsPDF();
        _pcAddonDB = await _rcLoadAddons();
        if (Object.keys(_materialCache).length === 0) await _loadMaterialCache();
    } catch (e) { console.warn('[PC다운] 작업지시서 라이브러리 로드 실패(디자인파일만 진행):', e); }

    showToast(`${ids.length}건 PC 자동화 다운 시작...`, 'info');
    let ok = 0, fail = 0;
    for (const id of ids) {
        try {
            // 2026-08-24: 작업지시서 생성에 전체 컬럼 필요 → select('*')
            const { data: order } = await sb.from('orders')
                .select('*')
                .eq('id', id).single();
            if (!order) { fail++; continue; }
            await _savePcAutomationOrder(order, _pcAddonDB);
            ok++;
        } catch (e) {
            console.error('[PC다운] 오류:', id, e);
            fail++;
        }
    }
    const msg = `PC 자동화: ${ok}건 저장 완료` + (fail > 0 ? `, ${fail}건 실패` : '');
    showToast(msg, fail > 0 ? 'warn' : 'success');
};

async function _savePcAutomationOrder(order, addonDB) {
    const customer = _sanitizeFsName(order.manager_name || `order_${order.id}`);
    const customerDir = await _getSubDir(_pcRootDirHandle, customer);

    const items = Array.isArray(order.items) ? order.items : [];
    // 자동화 다운로드는 작업지시서/견적서/_error_log 제외 — 고객 디자인 파일만
    const designFiles = (order.files || []).filter(f =>
        f && f.url && f.type !== '_error_log' && f.type !== 'order_sheet' && f.type !== 'quotation'
    );

    // 파일명에서 item index 추출 — 4가지 업로드 패턴 모두 지원:
    //   customer_file_NN_NN_xxx  (멀티 파일)
    //   customer_file_NN_xxx     (단일 파일)
    //   cutline_NN_NN_xxx
    //   cutline_NN_xxx
    // → 첫 2자리 숫자(또는 그 이상)가 item index (1-based)
    const fileByItem = {};
    for (const f of designFiles) {
        const m = (f.name || '').match(/^(?:customer_file|cutline)_(\d+)_/);
        if (m) {
            const itemIdx = parseInt(m[1], 10) - 1;
            (fileByItem[itemIdx] = fileByItem[itemIdx] || []).push(f);
        } else {
            (fileByItem['_unmatched'] = fileByItem['_unmatched'] || []).push(f);
        }
    }

    // 각 아이템별로 디자인 파일 저장 (새 이름 규칙)
    const enrichedItems = [];
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const code = item.product?.code || item.productCode || '';
        const sym = _symbolCache[code] || { symbol: '', label: '' };
        const symbol = _resolveSymbol(sym.symbol, item) || 'NOSYM';
        const label = sym.label || item.productName || item.product?.name || 'unknown';
        const itemFiles = fileByItem[i] || [];

        for (let fi = 0; fi < itemFiles.length; fi++) {
            const f = itemFiles[fi];
            const ext = ((f.name || '').split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
            const seq = String(fi + 1).padStart(2, '0');
            const baseName = `${_sanitizeFsName(symbol)}_${_sanitizeFsName(label)}_${customer}_${seq}`;
            try {
                const blob = await _fetchFileBlob(f.url);
                if (blob) await _writeFile(customerDir, `${baseName}.${ext || 'bin'}`, blob);
                else console.warn('[PC다운] blob null:', f.url);
            } catch (e) {
                console.error('[PC다운] 파일 저장실패:', f.name, e);
            }
        }

        enrichedItems.push({
            index: i + 1,
            product_code: code,
            product_name: item.productName || item.product?.name || '',
            print_symbol: symbol,
            print_label: label,
            symbol_template: sym.symbol || '',
            size_mm: { w: item.width || 0, h: item.height || 0 },
            qty: item.qty || 0,
            unit_price: item.price || 0,
            sides: item.product?._artworkType || '',
            addons: item.selectedAddons || {},
            addon_qty: item.addonQuantities || {},
            file_count: (fileByItem[i] || []).length,
        });
    }

    // _unmatched 파일도 같이 저장 (item 매칭 안 된 것들)
    if (fileByItem['_unmatched']?.length) {
        for (let fi = 0; fi < fileByItem['_unmatched'].length; fi++) {
            const f = fileByItem['_unmatched'][fi];
            try {
                const blob = await _fetchFileBlob(f.url);
                if (blob) await _writeFile(customerDir, `_extra_${String(fi+1).padStart(2,'0')}_${_sanitizeFsName(f.name || 'file')}`, blob);
            } catch (e) {}
        }
    }

    // order_info.json — Python json.load() 가능
    const info = {
        order_no: order.id,
        customer: order.manager_name || '',
        phone: order.phone || '',
        address: order.address || '',
        delivery_target_date: order.delivery_target_date || '',
        request_note: order.request_note || '',
        site_code: order.site_code || '',
        total_amount: order.total_amount || 0,
        status: order.status || '',
        order_date: order.order_date || order.created_at || '',
        items: enrichedItems,
    };
    const jsonBlob = new Blob([JSON.stringify(info, null, 2)], { type: 'application/json;charset=utf-8' });
    await _writeFile(customerDir, 'order_info.json', jsonBlob);

    // order_info.txt — 사람 읽기용
    let txt = '';
    txt += `주문번호: ${order.id}\n`;
    txt += `고객명: ${order.manager_name || ''}\n`;
    txt += `연락처: ${order.phone || ''}\n`;
    txt += `주소: ${order.address || ''}\n`;
    txt += `납기: ${order.delivery_target_date || ''}\n`;
    txt += `요청사항: ${order.request_note || ''}\n`;
    txt += `\n=== 품목 ===\n`;
    enrichedItems.forEach(it => {
        txt += `[${String(it.index).padStart(2,'0')}] ${it.print_symbol} | ${it.print_label} | ${it.product_name}\n`;
        txt += `     사이즈: ${it.size_mm.w}×${it.size_mm.h}mm · 수량: ${it.qty} · 면: ${it.sides || '-'}\n`;
        txt += `     파일수: ${it.file_count}개\n`;
    });
    const txtBlob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    await _writeFile(customerDir, 'order_info.txt', txtBlob);

    // 2026-08-24 (버그#36): 작업지시서 PDF 도 함께 저장.
    //   ① 주문에 저장된 order_sheet 파일(비복구본)이 있으면 그대로 사용
    //   ② 없으면 최신 데이터로 즉시 생성 (openWorkOrderFresh 와 동일한 generateRecoveryOrderSheet)
    try {
        const _osFile = (order.files || []).find(f => f && f.url && f.type === 'order_sheet' && !String(f.url).includes('recovery'));
        let _osBlob = null;
        if (_osFile) {
            try { _osBlob = await _fetchFileBlob(_osFile.url); } catch (e) { _osBlob = null; }
        }
        if (!_osBlob && addonDB && typeof generateRecoveryOrderSheet === 'function' && Array.isArray(order.items) && order.items.length) {
            // product 누락 항목 최소 보정 (openWorkOrderFresh 와 동일)
            const _fixed = Object.assign({}, order, {
                items: order.items.map(it => it.product ? it : Object.assign({}, it, {
                    product: { name: it.productName || it.product_name || '상품', code: it.productCode || '-', price: it.price || 0, img: '', w_mm: it.width || 0, h_mm: it.height || 0 }
                }))
            });
            try { _osBlob = await generateRecoveryOrderSheet(_fixed, addonDB); } catch (e) { console.warn('[PC다운] 작업지시서 생성 실패:', order.id, e); }
        }
        if (_osBlob) await _writeFile(customerDir, `작업지시서_${customer}_${order.id}.pdf`, _osBlob);
    } catch (e) { console.warn('[PC다운] 작업지시서 저장 실패:', order.id, e); }

    console.log(`[PC다운] 완료: ${customer} (주문 ${order.id})`);
}

// 폴더에 파일 쓰기
async function _writeFile(dirHandle, fileName, blob) {
    const safe = fileName.replace(/[\\/:*?"<>|]/g, '_');
    const fh = await dirHandle.getFileHandle(safe, { create: true });
    const writable = await fh.createWritable();
    await writable.write(blob);
    await writable.close();
}

window.refreshDriveColors = async (btn) => {
    const origText = btn?.innerText || '🎨 Drive 색상 갱신';
    if (btn) { btn.disabled = true; btn.innerText = '⏳ 갱신 중...'; }
    try {
        const { data, error } = await sb.functions.invoke('sync-order-to-drive', {
            body: { mode: 'refresh_colors' }
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        const n = data?.folders_processed || 0;
        const greens = (data?.results || []).filter(r => r.color === '#16a765').length;
        const reds = (data?.results || []).filter(r => r.color === '#f83a22').length;
        showToast(`✅ Drive 색상 갱신 완료: 총 ${n}개 폴더 (🟢 ${greens} / 🔴 ${reds})`, 'success', 4000);
    } catch (e) {
        console.error('refreshDriveColors error:', e);
        showToast('Drive 색상 갱신 실패: ' + (e?.message || e), 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = origText; }
    }
};

window.toggleAutoDownload = async () => {
    if (!_autoDownloadActive) {
        // 켜기: 먼저 폴더 선택
        if (!window.showDirectoryPicker) {
            showToast('이 브라우저는 폴더 저장을 지원하지 않습니다. Chrome을 사용해주세요.', 'error');
            return;
        }
        try {
            _rootDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        } catch (e) {
            // 사용자가 취소
            return;
        }
        _autoDownloadActive = true;
        const btn = document.getElementById('autoDownloadBtn');
        const status = document.getElementById('autoDownloadStatus');
        btn.textContent = '📥 자동다운 ON';
        btn.style.background = '#dcfce7';
        btn.style.borderColor = '#22c55e';
        btn.style.color = '#15803d';
        status.style.display = 'inline';
        status.textContent = '소재 DB 로딩...';
        await _loadMaterialCache();
        status.textContent = '대기중...';
        _autoDownloadLastChecked = new Date().toISOString();
        _runAutoDownloadCheck();
        _autoDownloadTimer = setInterval(_runAutoDownloadCheck, AUTO_DL_INTERVAL);
    } else {
        // 끄기
        _autoDownloadActive = false;
        const btn = document.getElementById('autoDownloadBtn');
        const status = document.getElementById('autoDownloadStatus');
        btn.textContent = '📥 자동다운 OFF';
        btn.style.background = '';
        btn.style.borderColor = '';
        btn.style.color = '';
        status.style.display = 'none';
        if (_autoDownloadTimer) { clearInterval(_autoDownloadTimer); _autoDownloadTimer = null; }
    }
};

// 수동 즉시 다운로드 (단일 주문) — ZIP 폴백
window.autoDownloadOrder = async (orderId) => {
    const { data: order } = await sb.from('orders')
        .select('id, files, manager_name, created_at, items, phone, address, request_note, total_amount, status, delivery_target_date, site_code, installation_time, delivery_period, assigned_team, is_province_install')
        .eq('id', orderId).single();
    if (!order) { showToast('주문을 찾을 수 없습니다.', 'error'); return; }
    if (Object.keys(_materialCache).length === 0) await _loadMaterialCache();

    if (_rootDirHandle) {
        await _saveOrderToFolder(order);
        showToast('폴더 저장 완료', 'success');
    } else {
        await _buildAndDownloadZip(order);
        showToast('ZIP 다운로드 완료', 'success');
    }
};

window.manualDownloadSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast('선택된 주문이 없습니다.', 'warn'); return; }

    // 폴더 미선택 시 폴더 선택 프롬프트
    if (!_rootDirHandle) {
        try {
            _rootDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        } catch (e) {
            showToast('폴더를 선택해주세요.', 'warn');
            return;
        }
    }

    if (Object.keys(_materialCache).length === 0) await _loadMaterialCache();

    showToast(`${ids.length}건 다운로드 시작...`, 'info');
    let ok = 0, fail = 0;
    for (const id of ids) {
        try {
            const { data: order } = await sb.from('orders')
                .select('id, files, manager_name, created_at, items, phone, address, request_note, total_amount, status, delivery_target_date, site_code, installation_time, delivery_period, assigned_team, is_province_install')
                .eq('id', id).single();
            if (!order) { fail++; continue; }
            const files = (order.files || []).filter(f => f.url && f.type !== '_error_log');
            if (files.length === 0) { continue; }

            await _saveOrderToFolder(order);
            ok++;
        } catch (e) {
            console.error('[수동다운] 오류:', id, e);
            fail++;
        }
    }
    const msg = `${ok}건 저장 완료` + (fail > 0 ? `, ${fail}건 실패` : '');
    showToast(msg, fail > 0 ? 'warn' : 'success');
};

// 2026-08-17: 송장 출력용 엑셀(CSV) 다운 — 체크한 주문의 주문번호/고객명/전화번호/주소/주문내역.
//   UTF-8 BOM CSV 로 저장 → Excel 에서 한글 정상 표시. 별도 라이브러리 불필요.
window.exportInvoiceExcelSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast('선택된 주문이 없습니다.', 'warn'); return; }
    showToast(`${ids.length}건 송장 데이터 조회 중...`, 'info');
    let fetched = [];
    try {
        const { data, error } = await sb.from('orders')
            .select('id, manager_name, phone, address, items, site_code')
            .in('id', ids);
        if (error) throw error;
        fetched = data || [];
    } catch (e) {
        console.error('[송장엑셀] 조회 실패:', e);
        showToast('주문 조회 실패: ' + (e.message || e), 'error');
        return;
    }
    const orderMap = {};
    fetched.forEach(o => { orderMap[String(o.id)] = o; });
    // 이모지/기호 제거 (송장은 텍스트만)
    const _clean = s => String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}️]/gu, '').replace(/\s+/g, ' ').trim();
    // 전화번호 서식 — Excel 이 숫자로 인식해 앞 0 을 떼는 문제 방지(하이픈=텍스트). KR=010-XXXX-XXXX, JP=일본 형식.
    const _fmtPhone = (raw, site) => {
        if (!raw) return '';
        const s = String(raw).trim();
        const hadPlus = /^\+/.test(s);
        let digits = s.replace(/[^\d]/g, '');
        const isJP = (site === 'JP') || /^\+?81/.test(s);
        if (isJP) {
            if (/^81/.test(digits) && (hadPlus || digits.length >= 11)) digits = '0' + digits.slice(2);
            if (/^0[789]0\d{8}$/.test(digits)) return digits.replace(/^(0[789]0)(\d{4})(\d{4})$/, '$1-$2-$3'); // 휴대폰
            if (/^0[36]\d{8}$/.test(digits)) return digits.replace(/^(0\d)(\d{4})(\d{4})$/, '$1-$2-$3');       // 도쿄/오사카
            if (digits.length === 10) return digits.replace(/^(\d{2,4})(\d{2,4})(\d{4})$/, '$1-$2-$3');
            if (digits.length === 11) return digits.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3');
            return digits || s;
        }
        // KR (기본)
        if (/^82/.test(digits) && (hadPlus || digits.length >= 11)) digits = '0' + digits.slice(2);
        if (/^01\d{9}$/.test(digits)) return digits.replace(/^(01\d)(\d{4})(\d{4})$/, '$1-$2-$3');   // 010-XXXX-XXXX
        if (/^01\d{8}$/.test(digits)) return digits.replace(/^(01\d)(\d{3})(\d{4})$/, '$1-$2-$3');    // 구형 010-XXX-XXXX
        if (/^02\d{8}$/.test(digits)) return digits.replace(/^(02)(\d{4})(\d{4})$/, '$1-$2-$3');       // 서울
        if (/^02\d{7}$/.test(digits)) return digits.replace(/^(02)(\d{3})(\d{4})$/, '$1-$2-$3');
        if (/^0\d{9}$/.test(digits)) return digits.replace(/^(0\d{2})(\d{3})(\d{4})$/, '$1-$2-$3');    // 지역 10자리
        if (/^0\d{10}$/.test(digits)) return digits.replace(/^(0\d{2})(\d{4})(\d{4})$/, '$1-$2-$3');   // 지역 11자리
        return s; // 알 수 없는 형식은 원본 유지(하이픈 등 포함될 수 있음)
    };
    const rows = [['주문번호', '고객명', '전화번호', '주소', '주문내역', '수량합계']];
    let miss = 0;
    ids.forEach(id => {
        const o = orderMap[String(id)];
        if (!o) { miss++; return; }
        let items = o.items;
        if (typeof items === 'string') { try { items = JSON.parse(items || '[]'); } catch (e) { items = []; } }
        if (!Array.isArray(items)) items = [];
        const itemText = items.length
            ? items.map(it => `${_clean(_omItemLabel(it))} (${it.qty || 1})`).join(' / ')
            : '';
        const qtySum = items.reduce((s, it) => s + (Number(it.qty) || 1), 0);
        rows.push([String(o.id), o.manager_name || '', _fmtPhone(o.phone, o.site_code), o.address || '', itemText, String(qtySum || '')]);
    });
    if (rows.length <= 1) { showToast('출력할 주문이 없습니다.', 'warn'); return; }
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = '﻿' + rows.map(r => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `송장_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    showToast(`${rows.length - 1}건 송장 엑셀 다운로드 완료` + (miss > 0 ? ` (${miss}건 조회안됨)` : ''), miss > 0 ? 'warn' : 'success');
};

async function _runAutoDownloadCheck() {
    if (!_autoDownloadActive || !_rootDirHandle) return;
    const status = document.getElementById('autoDownloadStatus');
    try {
        let query = sb.from('orders')
            .select('id, files, manager_name, created_at, items, phone, address, request_note, total_amount, status, delivery_target_date, site_code, installation_time, delivery_period, assigned_team, is_province_install')
            .neq('status', '임시작성').neq('status', '관리자차단')
            .not('status', 'in', '("취소요청","취소됨")')
            .order('created_at', { ascending: false })
            .limit(20);

        if (_autoDownloadLastChecked) {
            query = query.gte('created_at', _autoDownloadLastChecked);
        }

        const { data: orders, error } = await query;
        if (error) { console.error('[자동다운] 조회 오류:', error); return; }

        let saveCount = 0;
        for (const order of (orders || [])) {
            if (_autoDownloadedIds.has(order.id)) continue;
            const files = (order.files || []).filter(f => f.url && f.type !== '_error_log');
            if (files.length === 0) continue;

            await _saveOrderToFolder(order);
            _autoDownloadedIds.add(order.id);
            saveCount++;
        }

        _autoDownloadLastChecked = new Date().toISOString();
        const now = new Date().toLocaleTimeString();
        if (saveCount > 0) {
            status.textContent = `${now} - ${saveCount}건 저장완료`;
            status.style.color = '#22c55e';
            showToast(`${saveCount}건 주문 파일 자동 저장 완료`, 'success');
        } else {
            status.textContent = `${now} 체크완료`;
            status.style.color = '#64748b';
        }
    } catch (err) {
        console.error('[자동다운] 오류:', err);
        const status = document.getElementById('autoDownloadStatus');
        status.textContent = '오류 발생';
        status.style.color = '#ef4444';
    }
}

// ── 핵심: 주문을 선택한 폴더에 소재별로 분류 저장 ──
async function _saveOrderToFolder(order) {
    const files = (order.files || []).filter(f => f.url && f.type !== '_error_log');
    const items = order.items || [];
    const safeName = (order.manager_name || 'unknown').replace(/[\\/:*?"<>|]/g, '_');
    const orderFolderName = `${order.id}_${safeName}`;

    // 소재 분류
    const sheetFiles = files.filter(f => f.type === 'order_sheet');
    const quoteFiles = files.filter(f => f.type === 'quotation');
    const customerFiles = files.filter(f => f.type !== 'order_sheet' && f.type !== 'quotation');
    console.log(`[자동다운] 주문 #${order.id}: 전체파일 ${files.length}개, 고객파일 ${customerFiles.length}개`, customerFiles.map(f => f.type + ':' + f.name));

    const itemMaterials = items.map(item => {
        const code = item.product?.code || item.productCode || '';
        const cat = item.product?.category || '';
        const prodName = item.productName || item.product?.name || '';
        let mat = _materialCache[code] || item.product?.material || _materialCache['_cat_' + cat] || _materialCache['_name_' + prodName] || '';
        console.log(`[자동다운] 소재매칭: code=${code}, name=${prodName}, mat=${mat||'미분류'}`);
        const label = mat ? (MATERIAL_LABELS[mat] || mat.replace(/_/g, ' ')) : '미분류';
        return { item, material: mat, label };
    });

    const materialGroups = {};
    itemMaterials.forEach(im => {
        if (!materialGroups[im.label]) materialGroups[im.label] = [];
        materialGroups[im.label].push(im);
    });

    // 미분류가 아닌 실제 소재 그룹 우선, 없으면 미분류
    const realLabels = Object.keys(materialGroups).filter(l => l !== '미분류');
    const primaryLabel = realLabels.length > 0 ? realLabels[0] : '미분류';
    const targetLabels = realLabels.length > 0 ? realLabels : ['미분류'];

    // 고객 파일/작업지시서/견적서는 대표 소재 폴더에 1회만 저장
    const primaryDir = await _getSubDir(_rootDirHandle, primaryLabel);

    // 작업지시서 → 대표 소재폴더/작업지시서/
    if (sheetFiles.length > 0) {
        const sheetDir = await _getSubDir(primaryDir, '작업지시서');
        for (const f of sheetFiles) {
            try {
                const blob = await _fetchFileBlob(f.url);
                if (blob) await _writeFile(sheetDir, `${orderFolderName}_${f.name || 'sheet'}`, blob);
            } catch (e) { console.error('[자동다운] 작업지시서 저장실패:', f.name, e); }
        }
    }

    // 견적서 → 대표 소재폴더/견적서/
    if (quoteFiles.length > 0) {
        const quoteDir = await _getSubDir(primaryDir, '견적서');
        for (const f of quoteFiles) {
            try {
                const blob = await _fetchFileBlob(f.url);
                if (blob) await _writeFile(quoteDir, `${orderFolderName}_${f.name || 'quote'}`, blob);
            } catch (e) { console.error('[자동다운] 견적서 저장실패:', f.name, e); }
        }
    }

    // 고객 파일 → 대표 소재폴더 루트 (1회만)
    for (const f of customerFiles) {
        try {
            const blob = await _fetchFileBlob(f.url);
            if (blob) {
                await _writeFile(primaryDir, `${orderFolderName}_${f.name || 'file'}`, blob);
            } else {
                console.error(`[자동다운] 다운로드 실패 (blob=null): ${f.name}`, f.url);
            }
        } catch (e) { console.error('[자동다운] 파일 저장실패:', f.name, e); }
    }

    // 작업메모 PNG → 각 소재폴더별 (소재별 아이템 구분)
    for (const matLabel of targetLabels) {
        const matDir = matLabel === primaryLabel ? primaryDir : await _getSubDir(_rootDirHandle, matLabel);
        const matItems = materialGroups[matLabel] || [];
        const memoBlob = await _generateWorkMemo(order, matItems, matLabel);
        if (memoBlob) await _writeFile(matDir, `${orderFolderName}_작업메모.png`, memoBlob);
    }
}

// ── ZIP 폴백 (폴더 미선택 시 수동 다운로드용) ──
async function _buildAndDownloadZip(order) {
    const zip = new JSZip();
    const safeName = (order.manager_name || 'unknown').replace(/[\\/:*?"<>|]/g, '_');
    const zipName = `${order.id}_${safeName}`;
    const files = (order.files || []).filter(f => f.url && f.type !== '_error_log');
    const items = order.items || [];

    const sheetFiles = files.filter(f => f.type === 'order_sheet');
    const quoteFiles = files.filter(f => f.type === 'quotation');
    const customerFiles = files.filter(f => f.type !== 'order_sheet' && f.type !== 'quotation');

    const itemMaterials = items.map(item => {
        const code = item.product?.code || item.productCode || '';
        const cat = item.product?.category || '';
        const prodName = item.productName || item.product?.name || '';
        let mat = _materialCache[code] || item.product?.material || _materialCache['_cat_' + cat] || _materialCache['_name_' + prodName] || '';
        const label = mat ? (MATERIAL_LABELS[mat] || mat.replace(/_/g, ' ')) : '미분류';
        return { item, material: mat, label };
    });
    const materialGroups = {};
    itemMaterials.forEach(im => {
        if (!materialGroups[im.label]) materialGroups[im.label] = [];
        materialGroups[im.label].push(im);
    });
    const matLabels = Object.keys(materialGroups);
    const targetLabels = matLabels.length > 0 ? matLabels : ['미분류'];

    for (const matLabel of targetLabels) {
        // 작업지시서 → 소재폴더/작업지시서/
        for (const f of sheetFiles) {
            try { const blob = await _fetchFileBlob(f.url); if (blob) zip.file(`${matLabel}/작업지시서/${f.name || 'sheet'}`, blob); } catch (e) {}
        }
        // 견적서 → 소재폴더/견적서/
        for (const f of quoteFiles) {
            try { const blob = await _fetchFileBlob(f.url); if (blob) zip.file(`${matLabel}/견적서/${f.name || 'quote'}`, blob); } catch (e) {}
        }
        // 고객파일 → 소재폴더 루트
        for (const f of customerFiles) {
            try {
                const blob = await _fetchFileBlob(f.url);
                if (blob) zip.file(`${matLabel}/${f.name || 'file'}`, blob);
            } catch (e) { console.error('[자동다운] ZIP 파일 추가 실패:', f.name, e); }
        }
        const matItems = materialGroups[matLabel] || [];
        const memoBlob = await _generateWorkMemo(order, matItems, matLabel);
        if (memoBlob) zip.file(`${matLabel}/작업메모.png`, memoBlob);
    }

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `${zipName}.zip`);
}

async function _fetchFileBlob(url) {
    try {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) {
            console.warn('[자동다운] fetch 응답 오류:', res.status, url);
            return null;
        }
        return await res.blob();
    } catch (e) {
        // CORS 또는 네트워크 실패 → XHR 폴백
        console.warn('[자동다운] fetch 실패, XHR 시도:', url);
        return await new Promise(resolve => {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', url, true);
            xhr.responseType = 'blob';
            xhr.onload = () => resolve(xhr.status === 200 ? xhr.response : null);
            xhr.onerror = () => { console.error('[자동다운] XHR도 실패:', url); resolve(null); };
            xhr.send();
        });
    }
}

// 옵션 코드 → 표시명 변환
function _resolveAddonName(code) {
    if (_addonNameCache[code]) return _addonNameCache[code];
    const stripped = code.replace(/^opt_/, '');
    if (_addonNameCache[stripped]) return _addonNameCache[stripped];
    if (_addonNameCache['opt_' + code]) return _addonNameCache['opt_' + code];
    return stripped.replace(/_/g, ' ');
}

// ── 작업메모 이미지 (Canvas → Blob) ──
async function _generateWorkMemo(order, matItems, matLabel) {
    try {
        const canvas = document.createElement('canvas');
        const W = 700, lineH = 28;
        const items = matItems.map(m => m.item);
        const rowCount = Math.max(items.length, 1);

        // 옵션 줄 수 미리 계산 (제품타입/티셔츠/블라인드 포함)
        let optLineCount = 0;
        for (const item of items) {
            if (item.product?._artworkType) optLineCount++;
            if (item.product?._tshirtColorName) optLineCount++;
            if (item.product?._tshirtSize) optLineCount++;
            if (item.product?._blindSide) optLineCount++;
            if (item.selectedAddons && typeof item.selectedAddons === 'object') {
                optLineCount += Object.keys(item.selectedAddons).filter(k => item.selectedAddons[k]).length;
            }
        }

        // 높이 넉넉하게 (상단 테이블 + 하단 상세 + QR + 이미지)
        const imgH = 200; // 각 아이템 이미지 높이
        const H = 60 + 180 + 40 + rowCount * lineH + optLineCount * 22 + 60 + rowCount * 50 + optLineCount * 18 + 80 + 180 + 50 + rowCount * (imgH + 30);
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // 배경
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);

        // 헤더 바 — 국가별 색상
        const site = order.site_code || 'KR';
        const headerColor = site === 'JP' ? '#dc2626' : site === 'US' ? '#eab308' : '#1e293b';
        const headerTextColor = site === 'US' ? '#1e293b' : '#ffffff';
        ctx.fillStyle = headerColor;
        ctx.fillRect(0, 0, W, 56);
        ctx.fillStyle = headerTextColor;
        ctx.font = 'bold 24px Pretendard, sans-serif';
        ctx.fillText(`작업지시 - 주문 #${order.id}`, 18, 38);
        // 국가 뱃지
        const siteLabel = site === 'JP' ? '🇯🇵 JP' : site === 'US' ? '🇺🇸 US' : '🇰🇷 KR';
        ctx.font = 'bold 14px Pretendard, sans-serif';
        ctx.fillText(siteLabel, W - 70, 38);

        // 주문 기본 정보
        let y = 76;
        ctx.fillStyle = '#334155';
        ctx.font = '15px Pretendard, sans-serif';
        ctx.fillText(`고객명: ${order.manager_name || '-'}`, 18, y); y += 24;
        ctx.fillText(`연락처: ${order.phone || '-'}`, 18, y); y += 24;
        ctx.fillText(`주문일: ${order.created_at ? new Date(order.created_at).toLocaleString('ko-KR') : '-'}`, 18, y); y += 24;

        // 배송일 + 설치시간
        if (order.delivery_target_date) {
            ctx.font = 'bold 15px Pretendard, sans-serif';
            ctx.fillStyle = '#dc2626';
            let deliveryStr = `배송일: ${order.delivery_target_date}`;
            if (order.installation_time) deliveryStr += ` (설치 ${order.installation_time})`;
            ctx.fillText(deliveryStr, 18, y); y += 24;
        }

        // 소재
        ctx.font = 'bold 15px Pretendard, sans-serif';
        ctx.fillStyle = '#7c3aed';
        ctx.fillText(`소재: ${matLabel}`, 18, y); y += 24;

        // 요청사항
        ctx.fillStyle = '#334155';
        ctx.font = '14px Pretendard, sans-serif';
        if (order.request_note) {
            const note = order.request_note.replace(/##REF:[^#]+##/, '').trim();
            if (note) { ctx.fillText(`요청사항: ${note.substring(0, 60)}`, 18, y); y += 24; }
        }

        // 구분선
        y += 8;
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(W - 18, y); ctx.stroke();
        y += 14;

        // 상품 테이블 헤더
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(18, y, W - 36, 30);
        ctx.strokeStyle = '#e2e8f0'; ctx.strokeRect(18, y, W - 36, 30);
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 13px Pretendard, sans-serif';
        ctx.fillText('상품명', 28, y + 20);
        ctx.fillText('수량', 420, y + 20);
        ctx.fillText('크기', 510, y + 20);
        y += 36;

        // 상품 행
        for (const item of items) {
            const pName = (item.product?.name || '-').substring(0, 35);
            const qty = item.qty || 1;
            const wMm = item.product?.w_mm || item.w_mm || 0;
            const hMm = item.product?.h_mm || item.h_mm || 0;
            const size = wMm && hMm ? `${Math.round(wMm)}x${Math.round(hMm)}mm` : '-';

            ctx.fillStyle = '#334155';
            ctx.font = '14px Pretendard, sans-serif';
            ctx.fillText(pName, 28, y + 6);

            ctx.fillStyle = '#dc2626';
            ctx.font = 'bold 18px Pretendard, sans-serif';
            ctx.fillText(`${qty}개`, 420, y + 6);

            ctx.fillStyle = '#334155';
            ctx.font = '13px Pretendard, sans-serif';
            ctx.fillText(size, 510, y + 6);
            y += lineH + 4;

            // ★ 제품 타입 (패브릭/캔버스/티셔츠 등)
            const _typeNames = { fabric:'패브릭인쇄', canvas:'캔버스액자', paper:'종이포스터', acrylic:'아크릴액자', blind:'롤블라인드', mug:'머그컵', tshirt:'티셔츠인쇄', sticker:'스티커', cushion:'쿠션', keyring:'키링' };
            const _aType = item.product?._artworkType;
            if (_aType && _typeNames[_aType]) {
                ctx.font = 'bold 13px Pretendard, sans-serif';
                ctx.fillStyle = '#4f46e5';
                ctx.fillText(`  ▸ 제품종류: ${_typeNames[_aType]}`, 40, y + 2);
                y += 22;
            }
            // ★ 티셔츠 색상/사이즈
            if (item.product?._tshirtColorName) {
                ctx.font = '12px Pretendard, sans-serif';
                ctx.fillStyle = '#7c3aed';
                ctx.fillText(`  ▸ 티셔츠 컬러: ${item.product._tshirtColorName}`, 40, y + 2);
                y += 22;
            }
            if (item.product?._tshirtSize) {
                ctx.font = '12px Pretendard, sans-serif';
                ctx.fillStyle = '#7c3aed';
                ctx.fillText(`  ▸ 티셔츠 사이즈: ${item.product._tshirtSize}`, 40, y + 2);
                y += 22;
            }
            // ★ 블라인드 방향
            if (item.product?._blindSide) {
                ctx.font = '12px Pretendard, sans-serif';
                ctx.fillStyle = '#0284c7';
                ctx.fillText(`  ▸ 내림손잡이: ${item.product._blindSide === 'left' ? '좌측' : '우측'}`, 40, y + 2);
                y += 22;
            }

            // 옵션 상세
            if (item.selectedAddons && typeof item.selectedAddons === 'object') {
                const keys = Object.keys(item.selectedAddons).filter(k => item.selectedAddons[k]);
                if (keys.length > 0) {
                    for (const k of keys) {
                        const addonName = _resolveAddonName(k);
                        const addonVal = item.selectedAddons[k];
                        const qtyStr = (item.addonQuantities && item.addonQuantities[k]) ? ` x${item.addonQuantities[k]}` : '';
                        const valStr = (typeof addonVal === 'string' && addonVal !== 'true' && addonVal !== true && addonVal.length < 30) ? `: ${addonVal}` : '';
                        ctx.font = '12px Pretendard, sans-serif';
                        ctx.fillStyle = '#6366f1';
                        ctx.fillText(`  ▸ ${addonName}${valStr}${qtyStr}`, 40, y + 2);
                        y += 22;
                    }
                }
            }
        }
        if (items.length === 0) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '13px Pretendard, sans-serif';
            ctx.fillText('(아이템 정보 없음)', 28, y + 6);
            y += lineH;
        }

        // ── 주문 상세 요약 (상품별 수량/옵션/크기) ──
        y += 12;
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(W - 18, y); ctx.stroke();
        y += 16;

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 14px Pretendard, sans-serif';
        ctx.fillText('📋 주문 상세', 18, y); y += 24;

        for (const item of items) {
            const pName = (item.product?.name || '-').substring(0, 40);
            const qty = item.qty || 1;
            const wMm = item.product?.w_mm || item.w_mm || 0;
            const hMm = item.product?.h_mm || item.h_mm || 0;
            const sizeStr = wMm && hMm ? `${Math.round(wMm)}×${Math.round(hMm)}mm` : '';
            const wallCount = item.wallCount || 0;

            ctx.fillStyle = '#1e293b';
            ctx.font = 'bold 13px Pretendard, sans-serif';
            ctx.fillText(`• ${pName}`, 28, y);
            ctx.fillStyle = '#dc2626';
            ctx.font = 'bold 15px Pretendard, sans-serif';
            ctx.fillText(`× ${qty}`, 450, y);
            y += 20;

            // 크기/벽수
            if (sizeStr || wallCount) {
                ctx.fillStyle = '#475569';
                ctx.font = '12px Pretendard, sans-serif';
                let detailStr = '';
                if (sizeStr) detailStr += `크기: ${sizeStr}`;
                if (wallCount) detailStr += (detailStr ? '  |  ' : '') + `벽 ${wallCount}개`;
                ctx.fillText(`  ${detailStr}`, 40, y);
                y += 18;
            }

            // ★ 제품 타입/티셔츠/블라인드 정보
            const _tn2 = { fabric:'패브릭인쇄', canvas:'캔버스액자', paper:'종이포스터', acrylic:'아크릴액자', blind:'롤블라인드', mug:'머그컵', tshirt:'티셔츠인쇄', sticker:'스티커', cushion:'쿠션', keyring:'키링' };
            if (item.product?._artworkType && _tn2[item.product._artworkType]) {
                ctx.fillStyle = '#4f46e5'; ctx.font = 'bold 12px Pretendard, sans-serif';
                ctx.fillText(`    ▸ 제품종류: ${_tn2[item.product._artworkType]}`, 40, y); y += 18;
            }
            if (item.product?._tshirtColorName) {
                ctx.fillStyle = '#7c3aed'; ctx.font = '12px Pretendard, sans-serif';
                ctx.fillText(`    ▸ 컬러: ${item.product._tshirtColorName}`, 40, y); y += 18;
            }
            if (item.product?._tshirtSize) {
                ctx.fillStyle = '#7c3aed'; ctx.font = '12px Pretendard, sans-serif';
                ctx.fillText(`    ▸ 사이즈: ${item.product._tshirtSize}`, 40, y); y += 18;
            }
            if (item.product?._blindSide) {
                ctx.fillStyle = '#0284c7'; ctx.font = '12px Pretendard, sans-serif';
                ctx.fillText(`    ▸ 내림손잡이: ${item.product._blindSide === 'left' ? '좌측' : '우측'}`, 40, y); y += 18;
            }

            // 옵션 목록
            if (item.selectedAddons && typeof item.selectedAddons === 'object') {
                const keys = Object.keys(item.selectedAddons).filter(k => item.selectedAddons[k]);
                for (const k of keys) {
                    const addonName = _resolveAddonName(k);
                    const addonVal = item.selectedAddons[k];
                    const qtyStr = (item.addonQuantities && item.addonQuantities[k]) ? ` ×${item.addonQuantities[k]}` : '';
                    const valStr = (typeof addonVal === 'string' && addonVal !== 'true' && addonVal !== k && addonVal.length < 30) ? `: ${addonVal}` : '';
                    ctx.fillStyle = '#6366f1';
                    ctx.font = '12px Pretendard, sans-serif';
                    ctx.fillText(`    ▸ ${addonName}${valStr}${qtyStr}`, 40, y);
                    y += 18;
                }
            }
            // 2026-06-29: 파인텍스(가벽) 선택 색상
            if (item.finetexColor) {
                ctx.fillStyle = '#2563eb';
                ctx.font = 'bold 12px Pretendard, sans-serif';
                ctx.fillText(`    ▸ 파인텍스 색상: ${item.finetexColor}`, 40, y);
                y += 18;
            }
            y += 6;
        }

        // 총 금액
        ctx.fillStyle = '#334155';
        ctx.font = '13px Pretendard, sans-serif';
        ctx.fillText(`총 금액: ${(order.total_amount || 0).toLocaleString()}원`, 28, y);
        y += 20;

        // 배송일
        if (order.delivery_target_date) {
            ctx.fillStyle = '#dc2626';
            ctx.font = 'bold 13px Pretendard, sans-serif';
            let dlvStr = `배송일: ${order.delivery_target_date}`;
            if (order.installation_time) dlvStr += `  |  설치: ${order.installation_time}`;
            ctx.fillText(dlvStr, 28, y);
            y += 20;
        }

        // 구분선
        y += 8;
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(W - 18, y); ctx.stroke();
        y += 18;

        // QR코드
        const qrSize = 130;
        try {
            const qrContent = [
                `주문 #${order.id}`,
                `고객: ${order.manager_name || '-'}`,
                `연락처: ${order.phone || '-'}`,
                `소재: ${matLabel}`,
                order.delivery_target_date ? `배송일: ${order.delivery_target_date}` : '',
                order.installation_time ? `설치시간: ${order.installation_time}` : '',
            ].filter(Boolean).join('\n');
            const qrDataUrl = await QRCode.toDataURL(qrContent, { width: qrSize, margin: 1 });
            const qrImg = new Image();
            await new Promise((res, rej) => { qrImg.onload = res; qrImg.onerror = rej; qrImg.src = qrDataUrl; });
            ctx.drawImage(qrImg, W - qrSize - 28, y, qrSize, qrSize);
        } catch (e) {
            console.error('[자동다운] QR 생성 실패:', e);
        }

        // QR 왼쪽에 주문번호/상태
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 13px Pretendard, sans-serif';
        ctx.fillText(`주문번호: #${order.id}`, 28, y + 20);
        ctx.font = '13px Pretendard, sans-serif';
        ctx.fillText(`상태: ${order.status || '-'}`, 28, y + 42);
        ctx.fillText(`소재: ${matLabel}`, 28, y + 64);
        y += qrSize + 10;

        // ★ 아이템별 디자인 시안 이미지
        for (const item of items) {
            // 이미지 URL 후보: thumb > originalUrl > uploadedFiles > product.img
            let imgUrl = item.thumb || item.originalUrl;
            if (!imgUrl && item.uploadedFiles && item.uploadedFiles[0]) {
                imgUrl = item.uploadedFiles[0].thumb || item.uploadedFiles[0].originalUrl;
            }
            if (!imgUrl && item.product?.img) imgUrl = item.product.img;
            if (!imgUrl) continue;

            try {
                y += 10;
                ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.5;
                ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(W - 18, y); ctx.stroke();
                y += 10;

                ctx.fillStyle = '#64748b';
                ctx.font = 'bold 11px Pretendard, sans-serif';
                ctx.fillText(`< 디자인 시안 - ${(item.product?.name || '').substring(0, 30)} >`, 28, y);
                y += 14;

                const img = new Image();
                img.crossOrigin = 'anonymous';
                await new Promise((res, rej) => {
                    img.onload = res;
                    img.onerror = rej;
                    const ts = imgUrl.includes('?') ? '&t=' + Date.now() : '?t=' + Date.now();
                    img.src = imgUrl + ts;
                });

                const maxW = W - 60;
                const maxH = imgH;
                let dw = img.width, dh = img.height;
                if (dw > maxW) { dh = dh * maxW / dw; dw = maxW; }
                if (dh > maxH) { dw = dw * maxH / dh; dh = maxH; }
                const imgX = (W - dw) / 2;

                ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
                ctx.strokeRect(imgX - 2, y - 2, dw + 4, dh + 4);
                ctx.drawImage(img, imgX, y, dw, dh);
                y += dh + 10;
            } catch(e) {
                ctx.fillStyle = '#94a3b8';
                ctx.font = '11px Pretendard, sans-serif';
                ctx.fillText('(이미지 로드 실패)', 28, y);
                y += 20;
            }
        }

        // 하단 푸터
        y += 10;
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px Pretendard, sans-serif';
        ctx.fillText(`Chameleon Printing - ${new Date().toLocaleString('ko-KR')}`, 18, y);
        y += 20;

        // ★ 실제 사용한 높이로 캔버스 잘라내기 (빈 공간 제거)
        const finalH = Math.min(y, H);
        const trimmedCanvas = document.createElement('canvas');
        trimmedCanvas.width = W;
        trimmedCanvas.height = finalH;
        const trimCtx = trimmedCanvas.getContext('2d');
        trimCtx.drawImage(canvas, 0, 0);

        return await new Promise(resolve => trimmedCanvas.toBlob(resolve, 'image/png'));
    } catch (e) {
        console.error('[자동다운] 작업메모 생성 실패:', e);
        return null;
    }
}

// window에 노출 (별도 페이지에서 사이드바 nav 접근용)
Object.defineProperty(window, 'currentOrderStatus', { get: () => currentOrderStatus, set: v => { currentOrderStatus = v; } });
Object.defineProperty(window, 'currentPage', { get: () => currentPage, set: v => { currentPage = v; } });
let currentMgrOrderId = null;
let currentMgrFiles = [];
let staffList = [];

// [VIP 주문]
// VIP 메모 정리 (시스템 프리픽스 제거, 고객 내용만 표시)
function formatVipMemo(memo) {
    if (!memo) return '-';
    let m = memo;
    // [QUOTE REQUEST from xxx] 제거
    m = m.replace(/\[QUOTE REQUEST from [^\]]*\]\s*/gi, '');
    // Email: xxx 제거
    m = m.replace(/Email:\s*\S+\s*/gi, '');
    // Phone: xxx 제거
    m = m.replace(/Phone:\s*\S+\s*/gi, '');
    m = m.trim();
    if (!m || m === '|') return '-';
    // | 구분자 정리
    m = m.replace(/^\|\s*/, '').replace(/\s*\|\s*$/, '').trim();
    // HTML 이스케이프
    m = m.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return m || '-';
}

window.loadVipOrders = async () => {
    const tbody = document.getElementById('vipOrderListBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;"><div class="spinner"></div></td></tr>';

    try {
        const { data, error } = await sb.from('vip_orders')
            .select('id, created_at, status, customer_name, customer_phone, email, memo, files, preferred_manager')
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;
        if (!data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px; color:#999;">접수된 VIP 주문이 없습니다.</td></tr>';
            return;
        }

        // 2026-08-13 (버그#37): 본사배정(또는 미지정) + 미확인(대기중) 건을 맨 위로 + 강조 → 한눈에 체크.
        const _vipHqPending = function(it){
            var st = String(it.status || '');
            var mgr = String(it.preferred_manager || '');
            if (st.includes('상담중:')) mgr = st.replace('상담중:', '').trim();
            var isHQ = /본사/.test(mgr) || !mgr.trim();          // 본사배정 또는 미지정(아직 아무도 안 잡음)
            var isPending = !st.includes('상담중:') && st !== '확인됨';   // 대기중(미확인)
            return isHQ && isPending;
        };
        data.sort(function(a, b){
            var pa = _vipHqPending(a) ? 0 : 1, pb = _vipHqPending(b) ? 0 : 1;
            if (pa !== pb) return pa - pb;                       // 본사·미확인 먼저
            return new Date(b.created_at) - new Date(a.created_at);
        });
        tbody.innerHTML = '';
        const _ve = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        window._vipLeadLinks = {};   // 2026-10-15(버그#63): VIP 문의 → 상담채널 리드 링크
        data.forEach(item => {
            const _isHqPend = _vipHqPending(item);
            const realFiles = item.files ? item.files.filter(f => f.type !== '_error_log') : [];
            let filesHtml = realFiles.length ? realFiles.map(f => `<a href="${f.url}" target="_blank" class="btn btn-outline btn-sm" style="margin:2px; font-size:11px;">💾 ${f.name}</a>`).join('') : '<span style="color:#ccc;">파일 없음</span>';

            // 마커 해석: [LOCK:pw:manager] 또는 [QQ:카테고리]
            let rawMemo = item.memo || '';
            const lockMatch = rawMemo.match(/^\[LOCK:([^:]+):([^\]]+)\]\n?/);
            const lockedBy = lockMatch ? lockMatch[2] : null;
            if (lockMatch) rawMemo = rawMemo.replace(lockMatch[0], '');
            const qqMatch = rawMemo.match(/^\[QQ:([^\]]+)\]\n?/);
            // 마커: [QQ:카테고리] 또는 [QQ:카테고리|국가코드] (예: [QQ:롤원단|JP])
            const qqParts = qqMatch ? qqMatch[1].split('|') : [];
            const qqCategory = qqParts.length ? qqParts[0] : null;
            const qqCountry = qqParts.length > 1 ? qqParts[1] : null;
            const cleanMemo = qqMatch ? rawMemo.replace(qqMatch[0], '') : rawMemo;
            const unlocked = lockMatch ? sessionStorage.getItem('vipUnlock_' + item.id) === '1' : true;

            // 담당 (컨택한 매니저 or preferred_manager)
            const st = item.status || '';
            let assignedManager = item.preferred_manager || '';
            if (st.includes('상담중:')) assignedManager = st.replace('상담중:', '').trim();
            else if (lockedBy) assignedManager = lockedBy;
            const _hqAlert = _isHqPend ? `<div style="font-size:10px;color:#fbbf24;font-weight:800;margin-bottom:3px;white-space:nowrap;">🔔 확인요망</div>` : '';
            const _vipBadgeStyle = 'display:inline-block;width:96px;box-sizing:border-box;text-align:center;padding:5px 0;font-size:11px;font-weight:bold;border-radius:6px;';
            const managerBadge = _hqAlert + (assignedManager
                ? `<span style="${_vipBadgeStyle}background:#eef2ff;color:#4338ca;">${assignedManager}</span>`
                : `<span style="${_vipBadgeStyle}background:#fef3c7;color:#92400e;">본사/미지정</span>`);

            const catColor = { '허니콤':'#f59e0b', '종이매대':'#2563eb', '패브릭':'#db2777', '롤원단':'#0d9488' }[qqCategory] || '#475569';
            // 국가 표시 — 해외 접수만 국기 배지 (KR/국내는 표시 안 함)
            const COUNTRY_FLAG = { KR:'🇰🇷', JP:'🇯🇵', US:'🇺🇸', CN:'🇨🇳', SA:'🇸🇦', ES:'🇪🇸', DE:'🇩🇪', FR:'🇫🇷' };
            const countryBadge = (qqCountry && qqCountry !== 'KR')
                ? `<span class="badge" style="background:#1e293b;color:#fff;font-weight:800;padding:4px 8px;margin-left:4px;border:1px solid #475569;">${COUNTRY_FLAG[qqCountry] || ''} ${qqCountry}</span>`
                : '';
            const catBadgeCell = qqCategory
                ? `<span class="badge" style="background:${catColor};color:#fff;font-weight:800;padding:4px 10px;">🚀 ${qqCategory}</span>${countryBadge}`
                : `<span style="color:#94a3b8;">-</span>`;

            const statusBadge = st.includes('상담중:')
                ? `<span class="badge" style="background:#dbeafe;color:#1d4ed8;font-weight:bold;white-space:nowrap;">💬 ${assignedManager} 상담중</span>`
                : (st === '확인됨'
                    ? `<span class="badge" style="background:#dcfce7;color:#15803d;">✅ 완료</span>`
                    : `<span class="badge" style="background:#fee2e2;color:#ef4444;">대기중</span>`);

            // 2026-10-14(사장님): 목록에 고객명·연락처·요청내용·파일 다운로드를 바로 노출(상세보기 버튼 제거). 잠금 건은 열람 전까지 가림.
            const _nameCell = unlocked ? _ve(item.customer_name || '-') : '🔒';
            // 2026-10-16(#66): 이메일(선택 수집)도 연락처 칸에 함께 표시 — 상담 링크를 이메일로 보내기 쉽게.
            const _emailLine = (unlocked && item.email)
                ? `<div style="font-size:11px;color:#93c5fd;margin-top:3px;"><a href="mailto:${_ve(item.email)}" style="color:#93c5fd;">${_ve(item.email)}</a></div>`
                : '';
            const _phoneCell = unlocked ? (_ve(item.customer_phone || '-') + _emailLine) : '🔒';
            let _memoCell;
            if (!unlocked) {
                _memoCell = `🔒 ${_ve(lockedBy || '')} 잠금 <button class="btn btn-sm" style="background:#475569;color:#fff;border:none;font-size:10px;padding:2px 6px;" onclick="unlockVip(${item.id})">열람</button>`;
            } else {
                const _mt = (cleanMemo || '').trim();
                _memoCell = _mt
                    ? `<span title="${_ve(_mt)}">${_ve(_mt.slice(0, 90))}${_mt.length > 90 ? '…' : ''}</span>`
                    : '<span style="color:#64748b;">-</span>';
            }
            let _filesCell;
            if (!unlocked) _filesCell = '🔒';
            else if (realFiles.length) _filesCell = filesHtml + (realFiles.length > 1 ? `<button class="btn btn-sm" style="background:#0ea5e9;color:#fff;border:none;font-size:10px;margin:2px;padding:3px 8px;" onclick="downloadAllVipFiles(${item.id})">⬇ 전체</button>` : '');
            else _filesCell = '<span style="color:#64748b;">파일 없음</span>';
            // 2026-10-15(버그#63): 이 문의로 고객을 상담채널로 리드하는 링크(이름·전화·문의내용 자동세팅).
            try {
                const _leadObj = { n: item.customer_name || '', p: item.customer_phone || '', m: (cleanMemo || '').trim().slice(0, 500) };
                window._vipLeadLinks[item.id] = location.origin + '/?lead=' + encodeURIComponent(btoa(encodeURIComponent(JSON.stringify(_leadObj))));
            } catch (e) { window._vipLeadLinks[item.id] = ''; }
            const _leadBtn = window._vipLeadLinks[item.id]
                ? `<button class="btn btn-sm" style="background:#10b981;color:#fff;border:none;font-size:10px;font-weight:700;padding:4px 8px;" onclick="copyVipLeadLink(${item.id})" title="고객에게 보낼 상담 링크 복사 — 클릭하면 상담창이 열리고 이 문의가 자동 전송됩니다">📨 상담 링크</button>`
                : '';

            tbody.innerHTML += `
                <tr style="background:${_isHqPend ? '#3b2f0a' : (st === '대기중' || st === 'quote' ? '#1e1b4b' : '#0f172a')};color:#e2e8f0;${_isHqPend ? 'box-shadow: inset 4px 0 0 #fbbf24;' : ''}">
                    <td><input type="checkbox" class="vip-chk" value="${item.id}"></td>
                    <td>${new Date(item.created_at).toLocaleString()}</td>
                    <td>${managerBadge}<div style="margin-top:5px;"><button onclick="openVipAssignModal(${item.id})" style="${_vipBadgeStyle}background:#6366f1;color:#fff;border:none;cursor:pointer;">담당 지정</button></div></td>
                    <td>${catBadgeCell}</td>
                    <td style="font-size:12px;">${_nameCell}</td>
                    <td style="font-size:12px;white-space:nowrap;">${_phoneCell}</td>
                    <td style="font-size:12px;color:#cbd5e1;max-width:360px;line-height:1.5;">${_memoCell}</td>
                    <td style="font-size:11px;">${_filesCell}</td>
                    <td style="text-align:center;">${statusBadge}</td>
                    <td style="text-align:center;">${_leadBtn}</td>
                </tr>`;
        });
    } catch (e) {
        console.error(e);
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:red;">오류: ${e.message}</td></tr>`;
    }
};

// 2026-10-15(버그#63): VIP 문의 상담 리드 링크 복사 — 고객이 클릭하면 상담창 자동오픈 + 문의 자동전송.
window.copyVipLeadLink = (id) => {
    const u = (window._vipLeadLinks || {})[id];
    if (!u) { showToast('링크 생성 실패', 'error'); return; }
    const _ok = () => showToast('상담 링크 복사됨 — 고객에게 보내주세요 (문자/이메일)', 'success');
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(_ok).catch(() => window.prompt('상담 링크 (복사하세요):', u));
    } else { window.prompt('상담 링크 (복사하세요):', u); }
};

window.updateVipStatus = async (id, newStatus) => {
    const { error } = await sb.from('vip_orders').update({ status: newStatus }).eq('id', id);
    if (!error) loadVipOrders();
};

window.openVipAssignModal = (id) => {
    let modal = document.getElementById('vipAssignModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'vipAssignModal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99999;display:flex;align-items:center;justify-content:center;';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div style="background:#fff;border-radius:16px;padding:24px;width:360px;max-width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                <h3 style="margin:0;font-size:16px;font-weight:800;">📞 상담 담당자 선택</h3>
                <button onclick="document.getElementById('vipAssignModal').style.display='none'" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">&times;</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
                <button onclick="assignVipConsultant(${id},'은미')" style="padding:12px;border:1.5px solid #e2e8f0;border-radius:10px;background:#fff;cursor:pointer;font-size:14px;font-weight:600;text-align:left;">👩 <b>은미</b> 매니저</button>
                <button onclick="assignVipConsultant(${id},'성희')" style="padding:12px;border:1.5px solid #e2e8f0;border-radius:10px;background:#fff;cursor:pointer;font-size:14px;font-weight:600;text-align:left;">👩 <b>성희</b> 매니저</button>
                <button onclick="assignVipConsultant(${id},'지숙')" style="padding:12px;border:1.5px solid #e2e8f0;border-radius:10px;background:#fff;cursor:pointer;font-size:14px;font-weight:600;text-align:left;">👩 <b>지숙</b> 매니저</button>
                <button onclick="assignVipConsultant(${id},'연두')" style="padding:12px;border:1.5px solid #e2e8f0;border-radius:10px;background:#fff;cursor:pointer;font-size:14px;font-weight:600;text-align:left;">👩 <b>연두</b> 매니저</button>
                <button onclick="assignVipConsultant(${id},'동연')" style="padding:12px;border:1.5px solid #e2e8f0;border-radius:10px;background:#fff;cursor:pointer;font-size:14px;font-weight:600;text-align:left;">🧑 <b>동연</b> 매니저</button>
                <button onclick="assignVipConsultant(${id},'본사')" style="padding:12px;border:1.5px solid #0ea5e9;border-radius:10px;background:#f0f9ff;cursor:pointer;font-size:14px;font-weight:600;text-align:left;">🏢 <b>본사</b> 직접 처리</button>
            </div>
        </div>
    `;
};

window.assignVipConsultant = async (id, name) => {
    const newStatus = '상담중: ' + name;
    const { error } = await sb.from('vip_orders').update({ status: newStatus, preferred_manager: name }).eq('id', id);
    document.getElementById('vipAssignModal').style.display = 'none';
    if (error) { showToast('변경 실패: ' + error.message, 'error'); return; }
    showToast(`${name} 상담 배정 완료`, 'success');
    loadVipOrders();
};

// VIP 잠금: 담당 매니저가 비번을 걸어 다른 사람이 메모/전화번호를 못 보게 함
window.lockVip = async (id, manager) => {
    const pw = '1234'; // 고정 비번
    const { data: row, error: e1 } = await sb.from('vip_orders').select('memo').eq('id', id).single();
    if (e1) { showToast('로드 실패', 'error'); return; }
    const existing = (row.memo || '').replace(/^\[LOCK:[^\]]+\]\n?/, '');
    const marker = `[LOCK:${btoa(pw)}:${manager}]\n`;
    const { error } = await sb.from('vip_orders').update({ memo: marker + existing }).eq('id', id);
    if (error) { showToast('잠금 실패: ' + error.message, 'error'); return; }
    sessionStorage.setItem('vipUnlock_' + id, '1');
    showToast('잠금 완료', 'success');
    loadVipOrders();
};

window.unlockVip = async (id) => {
    const { data: row } = await sb.from('vip_orders').select('memo').eq('id', id).single();
    const m = (row?.memo || '').match(/^\[LOCK:([^:]+):([^\]]+)\]/);
    if (!m) { sessionStorage.setItem('vipUnlock_' + id, '1'); loadVipOrders(); return; }
    const pw = prompt(`${m[2]} 매니저가 잠금 처리한 문의입니다. 비밀번호를 입력하세요.`);
    if (!pw) return;
    if (btoa(pw) !== m[1]) { showToast('비밀번호가 일치하지 않습니다.', 'error'); return; }
    sessionStorage.setItem('vipUnlock_' + id, '1');
    showToast('열람 허용', 'success');
    loadVipOrders();
};

// VIP 첨부파일 일괄 다운로드 (ZIP)
window.downloadAllVipFiles = async (id) => {
    if (typeof JSZip === 'undefined') { showToast('JSZip 로드 안됨', 'error'); return; }
    const { data: row, error } = await sb.from('vip_orders').select('files, customer_name, created_at').eq('id', id).single();
    if (error) { showToast('로드 실패', 'error'); return; }
    const files = (row.files || []).filter(f => f.type !== '_error_log' && f.url);
    if (!files.length) { showToast('파일이 없습니다', 'warn'); return; }
    showToast('압축 중...', 'info');
    try {
        const zip = new JSZip();
        for (const f of files) {
            const resp = await fetch(f.url);
            if (!resp.ok) throw new Error(`${f.name} 다운로드 실패 (${resp.status})`);
            const blob = await resp.blob();
            zip.file(f.name, blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const stamp = new Date(row.created_at).toISOString().slice(0,10);
        const fname = `VIP_${row.customer_name||id}_${stamp}.zip`;
        if (typeof saveAs !== 'undefined') saveAs(zipBlob, fname);
        else {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(zipBlob); a.download = fname; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }
        showToast('다운로드 완료', 'success');
    } catch (e) { showToast('다운로드 오류: ' + e.message, 'error'); }
};

// QQ(빠른견적) 상세 팝업: 잠금이면 비번 입력 → 팝업으로 내용 표시
window.openVipDetail = async (id) => {
    const { data: item, error } = await sb.from('vip_orders').select('*').eq('id', id).single();
    if (error) { showToast('로드 실패', 'error'); return; }
    let memo = item.memo || '';
    const lockMatch = memo.match(/^\[LOCK:([^:]+):([^\]]+)\]\n?/);
    const lockedBy = lockMatch ? lockMatch[2] : null;
    const lockPwB64 = lockMatch ? lockMatch[1] : null;
    if (lockMatch) memo = memo.replace(lockMatch[0], '');
    const qqMatch = memo.match(/^\[QQ:([^\]]+)\]\n?/);
    const qqParts = qqMatch ? qqMatch[1].split('|') : [];
    const qqCategory = qqParts.length ? qqParts[0] : '';
    const qqCountry = qqParts.length > 1 ? qqParts[1] : null;
    if (qqMatch) memo = memo.replace(qqMatch[0], '');

    // 잠금 상태 → 매번 비번 확인 (세션 캐시 사용 안 함)
    if (lockMatch) {
        const pw = prompt(`🔒 ${lockedBy} 매니저가 잠금한 문의입니다.\n비밀번호를 입력하세요.`);
        if (!pw) return;
        if (btoa(pw) !== lockPwB64) { showToast('비밀번호가 일치하지 않습니다.', 'error'); return; }
    }

    const realFiles = (item.files || []).filter(f => f.type !== '_error_log');
    const isImg = (n) => /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(n);
    const filesHtml = realFiles.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:8px;">${realFiles.map(f => isImg(f.name)
            ? `<div style="display:flex;flex-direction:column;align-items:center;width:90px;">
                 <a href="${f.url}" target="_blank" style="display:block;width:90px;height:90px;border-radius:8px;overflow:hidden;border:1px solid #312e81;background:#1e1b4b;">
                   <img src="${f.url}" alt="${f.name}" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none'">
                 </a>
                 <a href="${f.url}" target="_blank" download="${f.name}" style="font-size:10px;color:#94a3b8;margin-top:3px;text-align:center;word-break:break-all;text-decoration:none;">💾 ${f.name.length>14?f.name.substring(0,12)+'…':f.name}</a>
               </div>`
            : `<a href="${f.url}" target="_blank" download="${f.name}" class="btn btn-outline btn-sm" style="margin:0;">📄 ${f.name}</a>`
          ).join('')}</div>
          <div style="margin-top:10px;"><button class="btn btn-sm" style="background:#0ea5e9;color:#fff;border:none;font-weight:700;" onclick="downloadAllVipFiles(${id})">📥 전체 일괄 다운로드 (${realFiles.length}개)</button></div>`
        : '<span style="color:#94a3b8;">첨부파일 없음</span>';

    let modal = document.getElementById('vipDetailModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'vipDetailModal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;';
        document.body.appendChild(modal);
    }
    const catColor = { '허니콤':'#f59e0b', '종이매대':'#2563eb', '패브릭':'#db2777', '롤원단':'#0d9488' }[qqCategory] || '#475569';
    const _CF = { KR:'🇰🇷', JP:'🇯🇵', US:'🇺🇸', CN:'🇨🇳', SA:'🇸🇦', ES:'🇪🇸', DE:'🇩🇪', FR:'🇫🇷' };
    const countryBadgeDetail = (qqCountry && qqCountry !== 'KR')
        ? `<span class="badge" style="background:#1e293b;color:#fff;font-weight:800;padding:6px 12px;font-size:14px;border:1px solid #475569;">${_CF[qqCountry] || ''} ${qqCountry}</span>`
        : '';
    const lockBtn = lockMatch
        ? `<button class="btn btn-sm" style="background:#fbbf24;color:#78350f;border:none;font-weight:700;" onclick="unlockVipPermanent(${id})">🔓 잠금 해제</button>`
        : `<button class="btn btn-sm" style="background:#312e81;color:#fff;border:none;font-weight:700;" onclick="document.getElementById('vipDetailModal').remove();assignQQAndLock(${id})">🔒 담당자 지정 + 잠금</button>`;

    modal.innerHTML = `
        <div style="background:#0f172a;color:#e2e8f0;border-radius:20px;padding:24px;width:560px;max-width:100%;max-height:92vh;overflow-y:auto;border:1px solid #312e81;box-shadow:0 20px 60px rgba(0,0,0,0.5);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid #312e81;">
                <div style="display:flex;align-items:center;gap:10px;">
                    ${qqCategory ? `<span class="badge" style="background:${catColor};color:#fff;font-weight:800;padding:6px 14px;font-size:14px;">🚀 ${qqCategory}</span>` : ''}
                    ${countryBadgeDetail}
                    <span style="color:#fbbf24;font-weight:800;">VIP 문의 상세</span>
                </div>
                <button onclick="document.getElementById('vipDetailModal').remove()" style="background:none;border:none;font-size:22px;cursor:pointer;color:#94a3b8;">&times;</button>
            </div>
            <div style="display:grid;grid-template-columns:90px 1fr;gap:10px;font-size:13px;">
                <div style="color:#94a3b8;">접수일시</div><div>${new Date(item.created_at).toLocaleString()}</div>
                <div style="color:#94a3b8;">담당</div><div>${item.preferred_manager || lockedBy || '<span style=color:#94a3b8>미지정</span>'}</div>
                <div style="color:#94a3b8;">고객명</div><div style="font-weight:700;color:#fbbf24;">${item.customer_name || '-'}</div>
                <div style="color:#94a3b8;">연락처</div><div style="font-weight:700;">${item.customer_phone || '-'}</div>
                ${item.email ? `<div style="color:#94a3b8;">이메일</div><div style="font-weight:700;"><a href="mailto:${item.email}" style="color:#93c5fd;">${item.email}</a></div>` : ''}
                <div style="color:#94a3b8;">요청내용</div>
                <div style="white-space:pre-wrap;background:#1e1b4b;padding:10px;border-radius:8px;">${(memo||'-').replace(/</g,'&lt;')}</div>
                <div style="color:#94a3b8;">첨부파일</div><div>${filesHtml}</div>
            </div>
            <div style="margin-top:18px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid #312e81;padding-top:14px;">
                ${lockBtn}
                <button class="btn btn-sm" style="background:#475569;color:#fff;border:none;" onclick="document.getElementById('vipDetailModal').remove()">닫기</button>
            </div>
        </div>`;
};

// QQ(빠른견적) 담당자 지정 + 즉시 잠금 (한번에 처리)
window.assignQQAndLock = async (id) => {
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `
        <div style="background:#fff;border-radius:16px;padding:24px;width:380px;max-width:90%;">
            <h3 style="margin:0 0 14px 0;font-size:16px;font-weight:800;">🔒 빠른견적 담당자 지정</h3>
            <div style="font-size:12px;color:#64748b;margin-bottom:14px;">담당자를 선택하면 내용에 비밀번호가 걸리며, 담당자 외에는 열람할 수 없습니다.</div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px;">
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="radio" name="qqMgr" value="은미"> 👩 은미 매니저</label>
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="radio" name="qqMgr" value="성희"> 👩 성희 매니저</label>
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="radio" name="qqMgr" value="지숙"> 👩 지숙 매니저</label>
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="radio" name="qqMgr" value="연두"> 👩 연두 매니저</label>
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="radio" name="qqMgr" value="본사"> 🏢 본사</label>
            </div>
            <div style="margin-bottom:14px;font-size:12px;color:#64748b;background:#f1f5f9;padding:10px;border-radius:8px;">🔑 고정 비밀번호: <b>1234</b></div>
            <div style="display:flex;gap:8px;">
                <button id="qqLockCancel" style="flex:1;padding:10px;border:1.5px solid #cbd5e1;border-radius:10px;background:#fff;cursor:pointer;">취소</button>
                <button id="qqLockOk" style="flex:2;padding:10px;border:none;border-radius:10px;background:#312e81;color:#fff;font-weight:800;cursor:pointer;">지정 + 잠금</button>
            </div>
        </div>`;
    document.body.appendChild(modal);
    modal.querySelector('#qqLockCancel').onclick = () => modal.remove();
    modal.querySelector('#qqLockOk').onclick = async () => {
        const mgr = modal.querySelector('input[name=qqMgr]:checked')?.value;
        const pw = '1234'; // 고정 비번
        if (!mgr) return showToast('담당자를 선택하세요', 'error');
        const { data: row } = await sb.from('vip_orders').select('memo').eq('id', id).single();
        const existing = (row?.memo || '').replace(/^\[LOCK:[^\]]+\]\n?/, '');
        const newMemo = `[LOCK:${btoa(pw)}:${mgr}]\n` + existing;
        const { error } = await sb.from('vip_orders').update({ memo: newMemo, preferred_manager: mgr, status: '상담중: ' + mgr }).eq('id', id);
        if (error) return showToast('실패: ' + error.message, 'error');
        showToast(`${mgr} 지정 + 잠금 완료`, 'success');
        modal.remove();
        loadVipOrders();
    };
};

window.unlockVipPermanent = async (id) => {
    const { data: row } = await sb.from('vip_orders').select('memo').eq('id', id).single();
    const m = (row?.memo || '').match(/^\[LOCK:([^:]+):([^\]]+)\]\n?/);
    if (!m) return;
    const pw = prompt(`${m[2]} 매니저의 잠금을 해제하려면 비밀번호를 입력하세요.`);
    if (!pw) return;
    if (btoa(pw) !== m[1]) { showToast('비밀번호가 일치하지 않습니다.', 'error'); return; }
    const cleaned = row.memo.replace(m[0], '');
    await sb.from('vip_orders').update({ memo: cleaned }).eq('id', id);
    sessionStorage.removeItem('vipUnlock_' + id);
    showToast('잠금 해제 완료', 'success');
    loadVipOrders();
};

window.deleteSelectedVipOrders = async () => {
    const checks = document.querySelectorAll('.vip-chk:checked');
    if (checks.length === 0) { showToast("선택된 항목이 없습니다.", "warn"); return; }
    if (!confirm(`${checks.length}건을 삭제하시겠습니까?`)) return;
    const ids = Array.from(checks).map(c => c.value);
    const { error } = await sb.from('vip_orders').delete().in('id', ids);
    if (!error) loadVipOrders();
};

// [환불완료 메모 편집]
window._editRefundMemo = async (orderId) => {
    const { data: order } = await sb.from('orders').select('admin_note').eq('id', orderId).single();
    const note = order?.admin_note || '';
    const lines = note.split('\n').filter(l => !l.startsWith('[환불완료]') && !l.includes('##CONTACT')).join('\n').trim();
    const newMemo = prompt('환불 메모 (주문 #' + orderId + '):', lines);
    if (newMemo === null) return; // 취소
    // 기존 환불완료 타임스탬프 보존
    const refLine = note.split('\n').find(l => l.startsWith('[환불완료]')) || '';
    const markers = note.split('\n').filter(l => l.includes('##CONTACT')).join('\n');
    const finalNote = [refLine, newMemo, markers].filter(Boolean).join('\n');
    await sb.from('orders').update({ admin_note: finalNote }).eq('id', orderId);
    showToast('메모 저장 완료', 'success');
    window.loadOrders();
};

// [통합 주문 로드]
window.loadOrders = async () => {
    const tbody = document.getElementById('orderListBody');
    if (!tbody) return;

    showLoading(true);
    window.updateActionButtons();
    
    try {
        const searchKeyword = document.getElementById('orderSearchInput').value.trim();
        const siteFilter = document.getElementById('filterSite').value;
        const managerFilter = document.getElementById('filterManager')?.value || 'all';
        const deliveryDateFilter = document.getElementById('filterDeliveryDate').value;
        const orderDateFilter = document.getElementById('filterOrderDate').value;

        // 스태프 목록 로드 (색상 표시용)
        if(staffList.length === 0) {
            const { data } = await sb.from('admin_staff').select('id, name, role, color');
            staffList = data || [];
            // v695: 매니저 필터 드롭다운 — 동적 FIELD_MANAGERS 사용
            // v696: 동명이인 dedupe (이름 같으면 가장 작은 id 만)
            const filterMgr = document.getElementById('filterManager');
            if (filterMgr) {
                const _FM = await getFieldManagerNames();
                const matched = staffList.filter(s => s.role === 'manager' && _FM.some(n => s.name.includes(n)));
                const _seen = new Map();
                matched.forEach(m => {
                    const k = String(m.name || '').trim();
                    if (!_seen.has(k) || Number(_seen.get(k).id) > Number(m.id)) _seen.set(k, m);
                });
                Array.from(_seen.values()).forEach(m => {
                    const opt = document.createElement('option');
                    opt.value = m.id;
                    opt.textContent = m.name;
                    filterMgr.appendChild(opt);
                });
            }
        }

        let query = sb.from('orders')
            .select('id, franchise_slug, status, total_amount, items, created_at, payment_status, payment_method, toss_payment_key, discount_amount, manager_name, phone, address, request_note, delivery_target_date, site_code, staff_manager_id, staff_driver_id, files, user_id, depositor_name, admin_note, receipt_info, attribution_channel' + (window.__hasDesignCompleteCol === false ? '' : ', design_complete, design_complete_at, design_complete_by'), { count: 'exact' })
            .order('created_at', { ascending: false });

        // [핵심 2] 임시작성 및 관리자차단 건 숨김
        // 2026-05-22: 국가/해외 필터 사용 시에는 임시작성(Stripe 누락 후보) 도 표시
        // 2026-11-20 버그#75: 정확한 주문번호(숫자) 검색 시에는 '임시작성' 도 보이게 한다.
        //   카드결제는 주문을 '임시작성'으로 먼저 만들고 결제성공 후 '접수됨'으로 전환하는데,
        //   전환이 누락되면(탭 조기 종료/confirm 실패, 특히 비회원) 결제됐어도 '임시작성'에 갇혀
        //   관리자가 주문번호로 검색해도 안 나왔다. (주문 9117 — 이선율 제보)
        const _overseaModes = ['__jp__','__us__','__overseas_pay__','__overseas_text__','__overseas__','__jp_text__','__en_text__'];
        const _numSearchLO = searchKeyword ? String(searchKeyword).replace(/[#＃,\s원¥$￥]/g, '') : '';
        const _isExactIdSearchLO = /^\d+$/.test(_numSearchLO);
        if (_overseaModes.includes(siteFilter) || _isExactIdSearchLO) {
            query = query.neq('status', '관리자차단');
        } else {
            query = query.neq('status', '임시작성').neq('status', '관리자차단');
        }

        // 필터 적용 (고도몰 스타일 세부 탭)
        if (currentOrderStatus === '전체') {
            query = query.not('status', 'in', '("취소요청","취소됨")');
        } else if (currentOrderStatus === '입금대기') {
            query = query.in('status', ['접수됨', '파일처리중', '접수대기', '제작준비']);
            query = query.not('payment_status', 'in', '("결제완료","입금확인")');
        } else if (currentOrderStatus === '결제완료') {
            query = query.in('status', ['접수됨', '파일처리중', '접수대기', '제작준비']);
            query = query.in('payment_status', ['결제완료', '입금확인']);
        } else if (currentOrderStatus === '칼선작업') {
            query = query.in('status', ['칼선작업', '제작중']);
        } else if (currentOrderStatus === '완료됨') {
            query = query.in('status', ['완료됨', '완료', '구매확정']);
        } else if (currentOrderStatus === '배송') {
            query = query.in('status', ['발송완료', '배송완료']);
        } else if (currentOrderStatus === '취소요청') {
            query = query.eq('status', '취소요청');
        } else if (currentOrderStatus === '주문취소') {
            query = query.eq('status', '취소됨').eq('payment_status', '주문취소');
        } else if (currentOrderStatus === '취소됨') {
            query = query.eq('status', '취소됨').eq('payment_status', '환불완료');
        } else if (currentOrderStatus === '환불대기') {
            query = query.eq('status', '취소됨').in('payment_status', ['환불대기', '본사승인']);
        } else if (currentOrderStatus === '환불실패') {
            query = query.eq('status', '취소됨').eq('payment_status', '환불실패');
        }

        if (deliveryDateFilter) query = query.eq('delivery_target_date', deliveryDateFilter);
        if (orderDateFilter) query = query.gte('created_at', orderDateFilter + 'T00:00:00').lte('created_at', orderDateFilter + 'T23:59:59');
        if (searchKeyword) {
            // 2026-07-07: 주문 금액 검색 추가 — 콤마/공백 제거 후 숫자면 주문번호(id)·주문금액(total_amount)도 매칭.
            // 2026-07-20: '#' 제거 추가. 화면·엑셀·외부 시트가 주문번호를 '#4607' 로 표기하는데
            //   여기서 '#' 를 안 벗겨서 isNum 이 false → 이름/전화 검색으로 빠지고 "주문이 없다" 로 보였다.
            //   (실제 사고: 일본 시딩 주문 #4607·#4600·#4567·#4626 을 시트에서 복사해 검색 → 전부 미검출)
            //   전각 ＃, 하이픈 표기(4,607)도 함께 정규화.
            const numKeyword = searchKeyword.replace(/[#＃,\s원¥$￥]/g, '');
            const isNum = /^\d+$/.test(numKeyword);
            if (isNum) {
                query = query.or(`manager_name.ilike.%${searchKeyword}%,phone.ilike.%${searchKeyword}%,depositor_name.ilike.%${searchKeyword}%,id.eq.${numKeyword},total_amount.eq.${numKeyword}`);
            } else {
                query = query.or(`manager_name.ilike.%${searchKeyword}%,phone.ilike.%${searchKeyword}%,depositor_name.ilike.%${searchKeyword}%`);
            }
        }
        // 국가별 필터 — site_code 기준(안정적). 일본어/영문 정규식은 PostgREST .or() 에서
        // 불안정하여 제거. 라벨이 KR 로 잘못된 해외 주문은 '해외 결제(Stripe)' 로 잡음.
        if (siteFilter === '__jp__' || siteFilter === '__jp_text__') {
            query = query.eq('site_code', 'JP');
        } else if (siteFilter === '__us__' || siteFilter === '__en_text__') {
            query = query.eq('site_code', 'US');
        } else if (siteFilter === '__overseas_pay__' || siteFilter === '__overseas_text__' || siteFilter === '__overseas__') {
            // 해외 결제 = Stripe 결제 또는 해외 site_code
            query = query.or('payment_method.ilike.*Stripe*,site_code.in.(JP,US,CN,SA,ES,DE,FR)');
        } else if (siteFilter === '__fr__') {
            query = query.not('franchise_slug', 'is', null);
        } else if (siteFilter !== 'all') query = query.eq('site_code', siteFilter);
        if (managerFilter === 'none') query = query.is('staff_manager_id', null);
        else if (managerFilter !== 'all') query = query.eq('staff_manager_id', managerFilter);

        const from = (currentPage - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;
        let { data, error, count } = await query.range(from, to);

        // 2026-05-14: design_complete 컬럼 미존재 시 (마이그레이션 전) graceful 재조회
        if (error && /design_complete/i.test(error.message || '')) {
            console.warn('[loadOrders] design_complete 컬럼 미존재 — fallback 으로 재조회');
            window.__hasDesignCompleteCol = false;
            // 재구축 — design 컬럼 제거된 select
            let q2 = sb.from('orders')
                .select('id, franchise_slug, status, total_amount, items, created_at, payment_status, payment_method, toss_payment_key, discount_amount, manager_name, phone, address, request_note, delivery_target_date, site_code, staff_manager_id, staff_driver_id, files, user_id, depositor_name, admin_note, receipt_info', { count: 'exact' })
                .order('created_at', { ascending: false })
                .neq('status', '임시작성').neq('status', '관리자차단');
            const fb = await q2.range(from, to);
            data = fb.data; error = fb.error; count = fb.count;
        }

        if (error) throw error;

        // 페이징 UI
        const pageLabel = document.getElementById('pageLabel');
        if(pageLabel) pageLabel.innerText = `Page ${currentPage} / ${Math.ceil((count||0)/itemsPerPage) || 1}`;
        const sumCount = document.getElementById('sumCount');
        if(sumCount) sumCount.innerText = (count || 0) + '건';
        // 매출 합계 (현재 페이지 기준)
        const sumRevenue = document.getElementById('sumRevenue');
        if(sumRevenue && data) {
            const total = data.reduce((acc, o) => acc + (o.total_amount || 0), 0);
            sumRevenue.innerText = total.toLocaleString() + '원';
        }

        tbody.innerHTML = '';
        if (!data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="14" style="text-align:center; padding:30px;">주문이 없습니다.</td></tr>';
            if(sumRevenue) sumRevenue.innerText = '0원';
            showLoading(false); return;
        }

        // 2026-05-16: 가맹점 주문 — slug → 상호 매핑 (배지 표시용)
        const _frMap = {};
        try {
            const _frSlugs = [...new Set(data.map(o => o.franchise_slug).filter(Boolean))];
            if (_frSlugs.length) {
                const { data: _frRows } = await sb.from('franchises').select('slug, company_name').in('slug', _frSlugs);
                (_frRows || []).forEach(f => { _frMap[f.slug] = f.company_name || f.slug; });
            }
        } catch(e) { console.warn('[loadOrders] franchise map', e); }

        // 2026-10-15(버그#62): 리셀러/가맹/골드 발주 주문에 등급 배지 — 본사가 식별·배정하도록 (franchise_slug 없는 메인사이트 발주 포함).
        const _roleMap = {};
        try {
            const _uids = [...new Set(data.map(o => o.user_id).filter(Boolean))];
            if (_uids.length) {
                const { data: _pr } = await sb.from('profiles').select('id, role').in('id', _uids);
                (_pr || []).forEach(p => { if (['reseller', 'franchise', 'gold'].indexOf(p.role) >= 0) _roleMap[p.id] = p.role; });
            }
        } catch(e) { console.warn('[loadOrders] role map', e); }
        const _roleBadge = (uid, hasFrSlug) => {
            const r = _roleMap[uid];
            if (!r || hasFrSlug) return '';   // 가맹점(store) 주문은 이미 🏪 배지가 있으므로 중복 방지
            const meta = { reseller: ['🚀 리셀러', '#6366f1'], franchise: ['🏭 가맹점', '#c2410c'], gold: ['🥇 골드가맹', '#d97706'] }[r];
            if (!meta) return '';
            return `<div style="margin-top:3px;background:${meta[1]};color:#fff;font-size:9px;font-weight:800;padding:2px 5px;border-radius:5px;line-height:1.3;" title="${meta[0]} 발주 — 담당 배정 확인">${meta[0]}</div>`;
        };

        // 2026-10-20(사장님): 디자이너↔주문 자동 연동 — 이 페이지 주문들의 design_request 배정 디자이너 매핑.
        //   design_request 는 description 에 '주문번호: N' + '[DESIGNER:uuid CLAIMED:..]' 를 담음.
        const _omDgnMap = {};
        try {
            const _oids = data.map(o => o.id);
            if (_oids.length) {
                const _orq = _oids.map(id => 'description.ilike.*주문번호: ' + id + '*').join(',');
                const { data: _drs } = await sb.from('design_requests')
                    .select('description')
                    .in('status', ['claimed', 'completed', 'settlement_requested', 'settled'])
                    .or(_orq).limit(800);
                const _dids = new Set(), _pending = [];
                (_drs || []).forEach(dr => {
                    const mo = String(dr.description || '').match(/주문번호:\s*(\d+)/);
                    const md = String(dr.description || '').match(/\[DESIGNER:([0-9a-fA-F-]{36})/);
                    if (mo && md && _oids.indexOf(Number(mo[1])) >= 0) { _pending.push({ ord: Number(mo[1]), did: md[1] }); _dids.add(md[1]); }
                });
                const _nameMap = {};
                if (_dids.size) {
                    const ids = [..._dids];
                    try { const { data: _dps } = await sb.from('designer_profiles').select('id, display_name').in('id', ids); (_dps || []).forEach(d => { if (d.display_name) _nameMap[d.id] = d.display_name; }); } catch (e) {}
                    const _miss = ids.filter(id => !_nameMap[id]);
                    if (_miss.length) { try { const { data: _pfs } = await sb.from('profiles').select('id, username, email').in('id', _miss); (_pfs || []).forEach(p => { _nameMap[p.id] = p.username || (p.email || '').split('@')[0] || '디자이너'; }); } catch (e) {} }
                }
                _pending.forEach(x => { const nm = _nameMap[x.did] || '디자이너'; (_omDgnMap[x.ord] = _omDgnMap[x.ord] || []); if (_omDgnMap[x.ord].indexOf(nm) < 0) _omDgnMap[x.ord].push(nm); });
            }
        } catch (e) { console.warn('[loadOrders] designer map', e); }
        window._omDesignerMap = _omDgnMap;

        data.forEach(order => {
            const items = typeof order.items === 'string' ? JSON.parse(order.items || '[]') : (order.items || []);
            const total = order.total_amount || 0;
            const site = order.site_code || 'KR';

            // 통화 변환 헬퍼 (DB는 KRW 기준 저장)
            const currRates = { KR: 1, JP: 0.2, US: 0.002, CN: 0.05, AR: 0.001, ES: 0.002, DE: 0.002, FR: 0.002, STORE: 1, GODO: 1 };
            const currSymbols = { KR: '', JP: '¥', US: '$', CN: '¥', AR: '﷼', ES: '€', STORE: '', GODO: '' };
            const rate = currRates[site] || 1;
            const sym = currSymbols[site] || '';
            const fmtAmt = (krw) => {
                const v = site === 'ES' ? (krw * rate).toFixed(2) : Math.round(krw * rate);
                if (site === 'KR' || site === 'STORE' || site === 'GODO') return Number(v).toLocaleString();
                if (site === 'AR') return `${Number(v).toLocaleString()} ﷼`;
                return `${sym}${Number(v).toLocaleString()}`;
            };
            
            // [스태프 선택] 본사 지정 주문 표시 + 특수 관리자에겐 "🏢 본사" 옵션이 포함된 드롭다운
            const isHqOrder = (order.admin_note || '').includes('[고객지정] 본사');
            let managerOpts;
            if (isHqOrder && !order.staff_manager_id && !_isPrivileged) {
                // 일반 관리자: 본사 배지만 (변경 불가)
                managerOpts = `<div style="background:#0ea5e9;color:#fff;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:bold;text-align:center;">🏢 본사</div>`;
            } else {
                // 특수 관리자 또는 일반 주문: 드롭다운 (본사 옵션 포함)
                managerOpts = createStaffSelectHTML(order.id, 'manager', order.staff_manager_id, isHqOrder);
            }
            const driverOpts = createStaffSelectHTML(order.id, 'driver', order.staff_driver_id);
            // 2026-08-16: 배송팀 드롭다운 (1팀/2팀/3팀) — assigned_team 연동
            const teamSelectHtml = createTeamSelectHTML(order.id, order.assigned_team);

            // 날짜 (월.일 + 배송일)
            const d = new Date(order.created_at);
            const orderDate = `${d.getMonth() + 1}.${d.getDate()}.`;
            let deliveryHtml = '';
            if (order.delivery_target_date) {
                const dd = new Date(order.delivery_target_date);
                const delDate = `${dd.getMonth() + 1}.${dd.getDate()}`;
                deliveryHtml = `<div style="font-size:11px; color:#e11d48; font-weight:bold; margin-top:2px; letter-spacing:-0.5px; cursor:pointer; text-decoration:underline dotted;" onclick="event.stopPropagation(); openDeliveryDateEdit('${order.id}','${order.delivery_target_date}')" title="클릭하여 배송일 변경">(배)${delDate}</div>`;
                // 2026-08-16: 시간대(시간) 크게 보이게 + 팀 + 지방 뱃지
                const periodLabels = { am:'🌅 오전(08-12)', pm:'☀️ 오후(12-18)', night:'🌙 야간(18-22)', any:'📅 시간무관' };
                const teamInfo = { seoul:{name:'1팀', bg:'#dbeafe', fg:'#1e40af'}, hwaseong:{name:'2팀', bg:'#fef3c7', fg:'#92400e'}, north:{name:'3팀', bg:'#e0e7ff', fg:'#4338ca'} };
                // 시간 라인 — period 우선, 없으면 installation_time(HH:MM)
                if (order.delivery_period && periodLabels[order.delivery_period]) {
                    deliveryHtml += `<div style="font-size:11px;font-weight:800;color:#4338ca;margin-top:2px;">${periodLabels[order.delivery_period]}</div>`;
                } else if (order.installation_time) {
                    deliveryHtml += `<div style="font-size:11px;font-weight:800;color:#991b1b;margin-top:2px;">⏰ ${order.installation_time}</div>`;
                }
                const badges = [];
                if (order.assigned_team && teamInfo[order.assigned_team]) {
                    const t = teamInfo[order.assigned_team];
                    badges.push(`<span style="background:${t.bg};color:${t.fg};font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;">${t.name}</span>`);
                }
                if (order.is_province_install) badges.push(`<span style="background:#fee2e2;color:#991b1b;font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;">지방</span>`);
                if (badges.length) deliveryHtml += `<div style="display:flex;gap:2px;margin-top:2px;flex-wrap:wrap;">${badges.join('')}</div>`;
            } else {
                deliveryHtml = `<div style="font-size:10px; color:#94a3b8; cursor:pointer; margin-top:2px;" onclick="event.stopPropagation(); openDeliveryDateEdit('${order.id}','')" title="배송일 지정">+배송일</div>`;
            }

            // ═══ [결제 칼럼] 결제수단 + 결제확인 상태만 표시 ═══
            const pmLower = (order.payment_method || '').toLowerCase();
            const isEasyPay = pmLower.includes('카카오') || pmLower.includes('네이버') || pmLower.includes('토스페이') || pmLower.includes('삼성페이') || pmLower.includes('애플페이') || pmLower.includes('페이');
            const isGodo = pmLower.includes('고도몰');
            const isCard = pmLower.includes('카드') || pmLower.includes('card') || pmLower.includes('stripe') || pmLower.includes('간편결제') || isEasyPay || isGodo;
            const isDeposit = pmLower.includes('예치금');
            const depositor = order.depositor_name || order.depositor || '';
            const _hasReceipt = !!(order.receipt_info && order.receipt_info.type && order.receipt_info.type !== 'none');
            // 2026-08-03 (버그#20): payment_method 미기록(매니저견적 수동확정 등)이라도 입금자명/증빙(세금계산서·현금영수증)이
            //   있으면 무통장으로 인식해 결제수단을 노출 (경리가 '-' 만 보고 방법을 몰라 헤매던 문제).
            // 2026-08-13: SNS 홍보 무료쿠폰(통합 포인트) 결제 — '수단 미기록' 대신 'SNS 이벤트 쿠폰' 으로 표기.
            const isPoint = pmLower.includes('포인트') || pmLower.includes('블로그체험단쿠폰') || pmLower.includes('쿠폰') || pmLower.includes('point');
            const isBank = !isPoint && (pmLower.includes('무통장') || pmLower.includes('bank') || (!isCard && !isDeposit && (!!depositor || _hasReceipt)));
            const isPaid = order.payment_status === '결제완료' || order.payment_status === '입금확인';

            let payHtml = '';
            if (isPoint) {
                payHtml = `<div style="font-size:11px;font-weight:bold;color:#a21caf;">🎁 SNS 이벤트 쿠폰</div>`;
                if (isPaid) payHtml += `<div style="font-size:10px;color:#15803d;">확인</div>`;
            } else if (isCard) {
                let label = '카드';
                if (pmLower.includes('stripe')) label = 'Stripe';
                else if (pmLower.includes('카카오')) label = '카카오페이';
                else if (pmLower.includes('네이버')) label = '네이버페이';
                else if (pmLower.includes('토스페이')) label = '토스페이';
                else if (pmLower.includes('삼성페이')) label = '삼성페이';
                else if (pmLower.includes('애플페이')) label = '애플페이';
                else if (pmLower.includes('고도몰')) label = '고도몰';
                payHtml = `<div style="font-size:11px;font-weight:bold;color:#2563eb;">💳 ${label}</div>`;
                payHtml += isPaid
                    ? `<div style="font-size:10px;color:#15803d;font-weight:bold;">승인완료</div>`
                    : `<div style="font-size:10px;color:#ef4444;">미결제</div>`;
            } else if (isDeposit) {
                payHtml = `<div style="font-size:11px;font-weight:bold;color:#7c3aed;">💰 예치금</div>`;
                if (isPaid) payHtml += `<div style="font-size:10px;color:#15803d;">확인</div>`;
            } else if (isBank) {
                payHtml = `<div style="font-size:11px;font-weight:bold;color:#d97706;">🏦 무통장</div>`;
                if (depositor) payHtml += `<div style="font-size:10px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55px;" title="${depositor}">${depositor}</div>`;
            } else if (isPaid) {
                // 2026-08-03 (버그#20): 결제완료인데 결제수단 미기록 — '-' 대신 경리가 확인하도록 명시.
                payHtml = `<div style="font-size:10px;color:#d97706;font-weight:bold;">⚠ 수단 미기록</div>`;
                if (depositor) payHtml += `<div style="font-size:10px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55px;" title="${depositor}">${depositor}</div>`;
            } else {
                payHtml = `<div style="font-size:10px;color:#94a3b8;">-</div>`;
            }
            // 미결제 + 취소/요청 아닌 주문 → 입금/취소 버튼
            if (!isPaid && order.status !== '취소됨' && order.status !== '취소요청') {
                if (currentOrderStatus === '입금대기') {
                    payHtml += `<button class="btn" style="width:100%;margin-top:4px;font-size:12px;padding:6px 4px;font-weight:bold;border-radius:6px;background:#15803d;color:#fff;" onclick="openDepositModal('${order.id}','${(order.manager_name||'').replace(/'/g,"\\'")}',${order.total_amount||0})">입금 / 취소</button>`;
                } else {
                    payHtml += `<button class="btn btn-sm" style="width:100%;margin-top:2px;font-size:10px;padding:1px 3px;background:#15803d;color:#fff;" onclick="openDepositModal('${order.id}','${(order.manager_name||'').replace(/'/g,"\\'")}',${order.total_amount||0})">입금/취소</button>`;
                }
            } else if (isPaid && !isCard) {
                payHtml += `<div style="font-size:10px;color:#15803d;font-weight:bold;">확인됨</div>`;
            }
            // ★ 증빙 뱃지
            if (order.receipt_info && order.receipt_info.type && order.receipt_info.type !== 'none') {
                const ri = order.receipt_info;
                const rl = ri.type === 'tax_invoice' ? '📄세금계산서' : '🧾현금영수증';
                payHtml += `<div style="font-size:9px;color:#7c3aed;cursor:pointer;text-decoration:underline;margin-top:2px;" onclick="event.stopPropagation();window.openReceiptInfo('${order.id}')">${rl}</div>`;
            }
            // 2026-08-05: 유입경로 배지 (구매직전 유입). 2026-08-13: 4분류로 통일 — 자연검색/광고/SNS링크/즐겨찾기 (QR·외부사이트·직접은 즐겨찾기로 통합)
            if (order.attribution_channel) {
                const _ac = order.attribution_channel;
                let _acColor = '#2563eb', _acLabel = '⭐ 즐겨찾기';
                if (_ac.indexOf('광고') === 0)      { _acColor = '#ef4444'; _acLabel = '📢 광고'; }
                else if (_ac === '자연검색')         { _acColor = '#16a34a'; _acLabel = '🔍 자연검색'; }
                else if (_ac === 'SNS')              { _acColor = '#8b5cf6'; _acLabel = '📱 SNS링크'; }
                payHtml += `<div style="font-size:9px; color:${_acColor}; margin-top:2px;" title="유입경로(구매직전)">${_acLabel}</div>`;
            }

            // ═══ [상태 칼럼] 주문 진행상태만 깔끔하게 ═══
            let statusHtml = '';
            const st = order.status;
            if (st === '접수됨' || st === '파일처리중' || st === '접수대기' || st === '제작준비') {
                statusHtml = `<span class="badge" style="background:#dbeafe;color:#1d4ed8;font-weight:bold;">접수됨</span>`;
            } else if (st === '칼선작업' || st === '제작중') {
                statusHtml = `<span class="badge" style="background:#fef3c7;color:#92400e;font-weight:bold;">🔨 제작중</span>`;
            } else if (st === '완료됨' || st === '완료' || st === '구매확정') {
                statusHtml = `<span class="badge" style="background:#dcfce7;color:#15803d;font-weight:bold;">✅ 완료</span>`;
            } else if (st === '발송완료') {
                statusHtml = `<span class="badge" style="background:#d1fae5;color:#065f46;font-weight:bold;">🚚 발송</span>`;
            } else if (st === '배송완료') {
                statusHtml = `<span class="badge" style="background:#a7f3d0;color:#064e3b;font-weight:bold;">📦 배송완료</span>`;
            } else if (st === '취소요청') {
                statusHtml = `<span class="badge" style="background:#fff7ed;color:#ea580c;font-weight:bold;border:1px solid #fed7aa;">❌ 취소요청</span>`;
            } else if (st === '취소됨') {
                const refSt = order.payment_status;
                if (refSt === '환불완료') {
                    const _note = order.admin_note || '';
                    const _refMatch = _note.match(/\[환불완료\]\s*(.+)/);
                    const _refTime = _refMatch ? _refMatch[1].trim() : '';
                    const _memoLines = _note.split('\n').filter(l => !l.startsWith('[환불완료]') && !l.includes('##CONTACT')).join('\n').trim();
                    statusHtml = `<span class="badge" style="background:#f0fdf4;color:#15803d;font-weight:bold;border:1px solid #bbf7d0;">✅ 환불완료</span>`
                        + (_refTime ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">${_refTime}</div>` : '')
                        + `<div style="margin-top:3px;"><button onclick="window._editRefundMemo(${order.id})" style="font-size:10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:4px;padding:1px 6px;cursor:pointer;color:#15803d;">📝메모</button></div>`
                        + (_memoLines ? `<div style="font-size:10px;color:#475569;margin-top:2px;max-width:100px;word-break:break-all;">${_memoLines.substring(0,50)}</div>` : '');
                } else if (refSt === '환불대기') {
                    statusHtml = `<span class="badge" style="background:#fffbeb;color:#d97706;font-weight:bold;border:1px solid #fde68a;">⏳ 환불대기</span>`;
                } else if (refSt === '본사승인') {
                    statusHtml = `<span class="badge" style="background:#dbeafe;color:#1d4ed8;font-weight:bold;border:1px solid #93c5fd;">✅ 본사승인</span>`;
                } else if (refSt === '환불실패') {
                    statusHtml = `<span class="badge" style="background:#fef2f2;color:#dc2626;font-weight:bold;border:1px solid #fecaca;">❌ 환불실패</span>`;
                } else if (refSt === '주문취소') {
                    statusHtml = `<span class="badge" style="background:#fee2e2;color:#dc2626;font-weight:bold;border:1px solid #fecaca;">🚫 주문취소</span>`;
                } else {
                    statusHtml = `<span class="badge" style="background:#fee2e2;color:#dc2626;">취소됨</span>`;
                }
            } else {
                statusHtml = `<span class="badge">${st}</span>`;
            }

            // [파일 버튼] — 파일 없으면 경고 표시 (_error_log 제외)
            const fCount = order.files ? order.files.filter(f => f.type !== '_error_log').length : 0;
            const fileIcon = fCount === 0 ? '⚠️' : '📂';
            const fileBtnStyle = fCount === 0 ? 'width:100%; padding:2px 0; font-size:12px; height:24px; background:#fef2f2; border-color:#fca5a5; color:#dc2626;' : 'width:100%; padding:2px 0; font-size:12px; height:24px;';
            const fileBtn = `<button class="btn btn-outline" style="${fileBtnStyle}" onclick="openFileModal('${order.id}')" title="파일목록">${fileIcon} ${fCount}</button>`;
            const zipBtn = fCount > 0 ? `<button class="btn btn-outline" style="width:100%; padding:2px 0; font-size:12px; height:24px; margin-top:2px; background:#f0fdf4; border-color:#86efac;" onclick="autoDownloadOrder('${order.id}')" title="ZIP 다운로드">📦 ZIP</button>` : '';
            const addBtn = `<label class="btn btn-sky" style="width:100%; padding:2px 0; font-size:12px; height:24px; margin-top:2px; display:inline-flex; align-items:center; justify-content:center; cursor:pointer;" title="파일추가"><i class="fa-solid fa-plus"></i><input type="file" style="display:none;" onchange="uploadFileDirect('${order.id}', this)"></label>`;

            // [렌더링]
            tbody.innerHTML += `
                <tr>
                    <td style="text-align:center;"><input type="checkbox" class="row-chk" value="${order.id}"></td>
                    <td style="text-align:center;"><span class="badge-site ${site.toLowerCase()}" style="cursor:pointer;" onclick="fixSiteCode('${order.id}')" title="클릭하여 변경">${site === 'STORE' ? '스토어' : site === 'GODO' ? '고도몰' : site}</span>${(pmLower.includes('stripe') && site === 'KR') ? '<div style="font-size:9px;color:#ef4444;">⚠️오류?</div>' : ''}${order.franchise_slug ? `<div style="margin-top:3px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;font-size:9px;font-weight:800;padding:2px 5px;border-radius:5px;line-height:1.3;" title="가맹점 주문 · /store/${order.franchise_slug}">🏪 ${_frMap[order.franchise_slug] || order.franchise_slug}</div>` : ''}${_roleBadge(order.user_id, !!order.franchise_slug)}</td>
                    <td style="text-align:center; line-height:1.2;">
                        <span style="color:#334155;">${orderDate}</span>
                        ${deliveryHtml}
                    </td>
                    <td><b style="cursor:pointer;color:#4f46e5;text-decoration:underline;" onclick="openCustomerInfo('${order.user_id || ''}','${(order.manager_name||'').replace(/'/g,"\\'")}','${order.phone||''}')">${order.manager_name}</b><br><span style="font-size:11px; color:#666;">${order.phone}</span></td>
                    
                    <td style="text-align:center; font-size:12px; color:#64748b; font-weight:bold; position:relative;">
                        <div>${order.id}</div>
                        <div style="cursor:pointer;margin-top:2px;" onclick="event.stopPropagation();openOrderMemo('${order.id}')" title="${(order.admin_note||'').replace(/"/g,'&quot;').replace(/\n/g,' ')}">
                            ${order.admin_note ? '<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:18px;text-align:center;font-weight:bold;">✉</span>' : '<span style="font-size:14px;opacity:0.3;">💬</span>'}
                        </div>
                        <div style="margin-top:5px; display:flex; flex-direction:column; gap:3px; align-items:stretch;">
                        ${(order.admin_note||'').includes('[COTTON-PRINT]') || (order.admin_note||'').includes('[Cotton Print')
                            ? `<a href="/cotton_workorder.html?id=${order.id}" target="_blank" style="padding:4px 8px; background:#78350f; color:#fde68a; font-size:10px; font-weight:600; border-radius:6px; text-decoration:none; text-align:center; white-space:nowrap;" title="Cotton Print 작업지시서 보기/인쇄" onclick="event.stopPropagation();">작업지시서</a>`
                            : `<a href="/workorder.html?id=${order.id}" target="_blank" style="padding:4px 8px; background:#78350f; color:#fde68a; font-size:10px; font-weight:600; border-radius:6px; text-decoration:none; text-align:center; white-space:nowrap;" title="작업지시서 — Chameleon Printing 스타일" onclick="event.stopPropagation();">작업지시서</a>`}
                        <div style="display:flex; gap:3px;">
                            <button type="button" onclick="event.stopPropagation();window.printOrderDoc('${order.id}','quote')" style="flex:1; padding:4px 6px; background:#eef2ff; color:#4338ca; font-size:10px; font-weight:600; border-radius:6px; border:1px solid #c7d2fe; cursor:pointer; font-family:inherit; white-space:nowrap;" title="견적서 출력(인쇄/저장)">견적서</button>
                            <button type="button" onclick="event.stopPropagation();window.printOrderDoc('${order.id}','statement')" style="flex:1; padding:4px 6px; background:#ecfeff; color:#0e7490; font-size:10px; font-weight:600; border-radius:6px; border:1px solid #a5f3fc; cursor:pointer; font-family:inherit; white-space:nowrap;" title="거래명세서 출력(인쇄/저장)">명세서</button>
                        </div>
                        ${(order.admin_note||'').includes('[MANAGER_QUOTE]') && !['칼선작업','제작중','완료됨','발송완료','배송완료'].includes(order.status)
                            ? `<button type="button" onclick="event.stopPropagation();window.openMgrQuoteEditor && window.openMgrQuoteEditor('${order.id}')" style="padding:4px 8px; background:#b45309; color:#fff; font-size:10px; font-weight:600; border-radius:6px; border:none; cursor:pointer; font-family:inherit; white-space:nowrap;" title="매니저 견적 — 칼선작업 이전까지 수정 가능">견적 수정</button>`
                            : ''}
                        ${order.design_complete
                            ? `<div style="padding:4px 8px; background:#dcfce7; color:#15803d; font-size:10px; font-weight:600; border-radius:6px; text-align:center; white-space:nowrap;" title="${order.design_complete_at ? new Date(order.design_complete_at).toLocaleString('ko-KR') : ''} — ${(order.design_complete_by||'').replace(/"/g,'&quot;')}">디자인완료</div>`
                            : ''}
                        ${_omDesignerBadge(order.id)}
                        </div>
                    </td>
                    
                    <td style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${items.length ? items.map(i => `${_omItemLabel(i)} (${i.qty || 1})`).join(', ') : '주문 내역 없음'}">${items.length ? items.map(i => `<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">- ${_omItemLabel(i)} (${i.qty || 1})</div>`).join('') : '<div style="color:#ef4444;font-weight:bold;">⚠️ 내역없음</div>'}</td>
                    
                    <td style="text-align:right;">${fmtAmt(total)}</td>
                    <td style="text-align:right; color:#ef4444;">${fmtAmt(order.discount_amount || 0)}</td>
                    <td style="text-align:right; color:#d97706;">${fmtAmt(order.used_deposit || 0)}</td>
                    <td style="text-align:right; font-weight:bold; color:#15803d;">${fmtAmt(order.actual_payment || total)}</td>
                    <td>${managerOpts} <div style="margin-top:2px;">${teamSelectHtml}</div></td>
                    
                    <td style="padding:2px 4px;">${fileBtn}${zipBtn}${addBtn}</td>

                    <td style="text-align:center; line-height:1.3; padding:2px;">${payHtml}</td>
                    <td style="text-align:center; padding:2px;">${statusHtml}</td>
                </tr>`;
        });
    } catch (e) {
        console.error(e);
        tbody.innerHTML = `<tr><td colspan="14" style="text-align:center; color:red;">${e.message}</td></tr>`;
    } finally {
        showLoading(false);
        updateCancelReqBadge();
    }
};
// 2026-10-20(사장님): 주문행에 배정된 디자이너 표시 (window._omDesignerMap 은 loadOrders 에서 채움)
function _omDesignerBadge(orderId) {
    const m = window._omDesignerMap || {};
    const names = m[orderId] || m[Number(orderId)] || m[String(orderId)];
    if (!names || !names.length) return '';
    const esc = (typeof _ve === 'function') ? _ve : (s => String(s == null ? '' : s));
    return `<div style="padding:4px 8px; background:#faf5ff; color:#7c3aed; font-size:10px; font-weight:600; border-radius:6px; text-align:center; white-space:nowrap;" title="배정된 디자이너">디자이너 ${names.map(esc).join(', ')}</div>`;
}
function createStaffSelectHTML(orderId, role, selectedId, isHqOrder) {
    let opts = `<option value="">미지정</option>`;

    // 기본 스타일 (미지정 상태)
    let style = `background-color: #ffffff; color: #334155; border: 1px solid #e2e8f0;`;

    // ★ 매니저: chatbot_knowledge._managers 에 등록된 사람만 표시 (v695 동적 로드)
    //   캐시가 비어 있으면 폴백 + 백그라운드 로드 트리거 (다음 호출부터 정확).
    const FIELD_MANAGERS = _fieldMgrCache || (function(){ getFieldManagerNames(); return ['은미','성희','지숙','연두']; })();
    let filteredStaff = staffList.filter(s => {
        if (s.role !== role) return false;
        if (role === 'manager') return FIELD_MANAGERS.some(n => s.name.includes(n));
        return true;
    });
    // v696: admin_staff 에 동일 이름 중복 row 가 있으면 dedupe (가장 작은 id = 최초 등록 우선)
    if (role === 'manager') {
        const seen = new Map();
        filteredStaff.forEach(s => {
            const key = String(s.name || '').trim();
            if (!seen.has(key) || Number(seen.get(key).id) > Number(s.id)) seen.set(key, s);
        });
        filteredStaff = Array.from(seen.values());
    }

    // 특수 관리자 — 매니저 드롭다운에 "🏢 본사" 옵션 추가
    if (role === 'manager' && _isPrivileged) {
        const hqSelected = !!isHqOrder && !selectedId;
        if (hqSelected) style = `background-color: #0ea5e9; color: #ffffff; border: 1px solid #0284c7; font-weight:bold;`;
        opts += `<option value="__HQ__" ${hqSelected?'selected':''}>🏢 본사</option>`;
    }

    filteredStaff.forEach(s => {
        const isSelected = String(s.id) === String(selectedId);
        if (isSelected && s.color) {
            // 선택된 스태프가 있으면 배경색을 스태프 색상으로, 글자는 흰색으로 변경
            style = `background-color: ${s.color}; color: #ffffff; border: 1px solid ${s.color}; font-weight:bold;`;
        }
        opts += `<option value="${s.id}" ${isSelected ? 'selected' : ''}>${s.name}</option>`;
    });

    // ★ 매니저가 이미 배정된 경우 변경 불가 (잠금) — 특수 관리자는 예외
    const isLocked = role === 'manager' && selectedId && !_isPrivileged;
    const disabledAttr = isLocked ? 'disabled' : '';
    const lockStyle = isLocked ? 'cursor:not-allowed;opacity:0.85;' : '';

    return `<select class="staff-select" style="${style}${lockStyle}" ${disabledAttr} onchange="updateOrderStaff('${orderId}', '${role}', this)">
                ${opts}
            </select>`;
}
// 2026-08-16: 배송팀 선택 (1팀/2팀/3팀) — assigned_team 에 직접 연동 (기사앱·배송관리 스케줄과 동일 필드)
function createTeamSelectHTML(orderId, team) {
    const teams = [['','미지정'],['seoul','1팀'],['hwaseong','2팀'],['north','3팀']];
    const colors = { seoul:'#dbeafe', hwaseong:'#fef3c7', north:'#e0e7ff' };
    const cur = team || '';
    const style = colors[cur] ? `background:${colors[cur]};color:#1e293b;border:1px solid #cbd5e1;font-weight:700;` : `background:#fff;color:#334155;border:1px solid #e2e8f0;`;
    const opts = teams.map(([v,l]) => `<option value="${v}" ${v===cur?'selected':''}>${l}</option>`).join('');
    return `<select class="staff-select" style="${style}" onchange="updateOrderTeam('${orderId}', this)">${opts}</select>`;
}
window.updateOrderTeam = async function(orderId, sel) {
    const team = sel.value || null;
    const names = { seoul:'1팀', hwaseong:'2팀', north:'3팀' };
    try {
        const { error } = await sb.from('orders').update({ assigned_team: team }).eq('id', orderId);
        if (error) throw error;
        showToast(team ? `✓ ${names[team]}(으)로 배정 (기사앱 반영)` : '팀 미지정', 'success', 1500);
    } catch (e) { showToast('팀 변경 실패: ' + e.message, 'error'); }
};
// [사이트 코드 수정] 관리자가 site_code를 직접 변경
window.fixSiteCode = async (orderId) => {
    const newCode = prompt('사이트 코드 변경 (KR / JP / US / STORE / GODO):', '');
    if (!newCode) return;
    const code = newCode.trim().toUpperCase();
    if (!['KR', 'JP', 'US', 'CN', 'AR', 'ES', 'STORE', 'GODO'].includes(code)) { showToast('KR, JP, US, STORE, GODO 등 입력', "warn"); return; }
    const { error } = await sb.from('orders').update({ site_code: code }).eq('id', orderId);
    if (error) { showToast('변경 실패: ' + error.message, "error"); return; }
    showToast(`주문 #${orderId} → ${code} 변경 완료`, "success");
    loadOrders();
};

window.filterOrders = (status, btn) => {
    currentOrderStatus = status;
    // 모든 탭 버튼 비활성화 (2줄 모두)
    document.querySelectorAll('#sec-orders [id^="btnFilter"]').forEach(b => {
        b.classList.remove('btn-primary');
        b.classList.add('btn-outline');
        b.style.fontWeight = '';
    });
    if(btn) {
        btn.classList.remove('btn-outline');
        btn.classList.add('btn-primary');
        btn.style.fontWeight = 'bold';
    }
    currentPage = 1;
    loadOrders();
};

window.toggleAll = (el) => { document.querySelectorAll('.row-chk').forEach(c => c.checked = el.checked); };
window.resetPage = () => { currentPage = 1; };
window.changePage = (step) => { if(currentPage + step > 0) { currentPage += step; loadOrders(); } };

window.updateActionButtons = () => {
    const div = document.getElementById('action-buttons');
    if(!div) return;
    const s = currentOrderStatus;
    if (s === '입금대기') {
        div.innerHTML = `<button class="btn btn-success" onclick="confirmDepositSelected()">일괄 입금처리</button><button class="btn btn-danger" onclick="cancelDepositSelected()">🚫 주문취소</button><button class="btn" onclick="sendOrderErrorSelected()" style="background:#f59e0b;color:#fff;font-weight:bold;">⚠️ 주문에러</button>`;
    } else if (s === '결제완료') {
        div.innerHTML = `<button class="btn btn-primary" onclick="changeStatusSelected('칼선작업')">작업시작</button><button class="btn btn-danger" onclick="adminCancelSelected()">❌ 주문취소</button><button class="btn" onclick="sendOrderErrorSelected()" style="background:#f59e0b;color:#fff;font-weight:bold;">⚠️ 주문에러</button>`;
    } else if (s === '칼선작업') {
        div.innerHTML = `<button class="btn btn-success" onclick="downloadBulkFiles()">다운로드</button><button class="btn btn-vip" onclick="changeStatusSelected('완료됨')">완료처리</button><button class="btn btn-danger" onclick="adminCancelSelected()">❌ 주문취소</button><button class="btn" onclick="sendOrderErrorSelected()" style="background:#f59e0b;color:#fff;font-weight:bold;">⚠️ 주문에러</button>`;
    } else if (s === '완료됨') {
        div.innerHTML = `<button class="btn btn-primary" onclick="changeStatusSelected('발송완료')">발송처리</button><button class="btn btn-danger" onclick="adminCancelSelected()">❌ 주문취소</button>`;
    } else if (s === '배송') {
        div.innerHTML = `<button class="btn btn-outline" onclick="changeStatusSelected('배송완료')">배송완료</button><button class="btn btn-danger" onclick="deleteOrdersSelected(true)">영구삭제</button>`;
    } else if (s === '취소요청') {
        div.innerHTML = `<button class="btn btn-success" onclick="approveCancelSelected()" style="font-weight:bold;">💳 카드 취소승인</button><button class="btn" onclick="completeCashRefundSelected()" style="font-weight:bold;background:#d97706;color:white;">💰 현금 환불완료</button><button class="btn btn-outline" onclick="rejectCancelSelected()" style="font-weight:bold;">🔙 취소거절</button>`;
    } else if (s === '주문취소') {
        const restoreBtn = _isPrivileged ? `<button class="btn btn-success" onclick="restoreCanceledSelected()" style="font-weight:bold;background:#10b981;color:#fff;">🔄 주문 복구</button>` : '';
        div.innerHTML = restoreBtn + `<button class="btn btn-danger" onclick="deleteOrdersSelected(true)">영구삭제</button>`;
    } else if (s === '취소됨') {
        const restoreBtn = _isPrivileged ? `<button class="btn btn-success" onclick="restoreCanceledSelected()" style="font-weight:bold;background:#10b981;color:#fff;">🔄 주문 복구</button>` : '';
        div.innerHTML = restoreBtn + `<button class="btn btn-danger" onclick="deleteOrdersSelected(true)">영구삭제</button>`;
    } else if (s === '환불대기') {
        div.innerHTML = `<button class="btn btn-success" onclick="approveRefundHQ()" style="font-weight:bold;">✅ 본사승인 (카드=PG환불, 무통장=승인만)</button><button class="btn" onclick="completeRefundSelected()" style="font-weight:bold;background:#2563eb;color:white;">💰 환불완료 (경리팀 송금 후)</button><button class="btn btn-outline" onclick="rejectRefundSelected()" style="font-weight:bold;">🔙 환불거절</button>`;
    } else if (s === '환불실패') {
        div.innerHTML = `<button class="btn btn-warning" onclick="retryRefundSelected()" style="background:#dc2626;color:white;">🔄 환불 재시도</button><button class="btn btn-danger" onclick="deleteOrdersSelected(true)">영구삭제</button>`;
    } else {
        // 전체 탭
        div.innerHTML = `<button class="btn btn-danger" onclick="adminCancelSelected()">❌ 주문취소</button><button class="btn" onclick="sendOrderErrorSelected()" style="background:#f59e0b;color:#fff;font-weight:bold;">⚠️ 주문에러</button><button class="btn btn-danger" onclick="deleteOrdersSelected(true)" style="margin-left:4px;">선택 삭제</button>`;
    }
    // 모든 탭에 공통 버튼 추가
    div.innerHTML += `<button class="btn" onclick="manualDownloadSelected()" style="background:#0ea5e9;color:white;margin-left:6px;">📥 수동다운</button>`;
    div.innerHTML += `<button class="btn" onclick="pcAutoDownloadSelected()" style="background:#7c3aed;color:white;margin-left:4px;" title="PC 자동화용 별도 다운 — 고객명 폴더 + 기호 파일명 + order_info.json">🤖 PC다운</button>`;
    div.innerHTML += `<button class="btn" onclick="photoUploadSelected()" style="background:#10b981;color:white;margin-left:4px;">📷 제작사진</button>`;
    div.innerHTML += `<button class="btn" onclick="inquirySelected()" style="background:#8b5cf6;color:white;margin-left:4px;">💬 문의답변</button>`;
    div.innerHTML += `<button class="btn" onclick="exportInvoiceExcelSelected()" style="background:#0f766e;color:white;margin-left:4px;" title="체크한 주문의 고객명/전화/주소/주문내역/주문번호를 엑셀(CSV)로 다운">송장 엑셀</button>`;
};

window.photoUploadSelected = () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length !== 1) { showToast("사진 업로드할 주문 1건만 선택하세요.", "warn"); return; }
    window.openProductionPhotoUpload(parseInt(ids[0]));
};

window.inquirySelected = () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length !== 1) { showToast("문의 답변할 주문 1건만 선택하세요.", "warn"); return; }
    window.openAdminInquiryPanel(parseInt(ids[0]));
};

window.changeStatusSelected = async (status) => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if(ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    await sb.from('orders').update({ status }).in('id', ids);

    // ★ 완료 상태 전환 시 작품 판매 수익 정산 (partner_settlements → 예치금 지급)
    const completedStates = ['완료됨', '발송완료', '배송완료', '구매확정'];
    if (completedStates.includes(status)) {
        for (const orderId of ids) {
            try { await processArtworkSettlement(orderId); } catch(e) { console.error('정산 실패:', orderId, e); }
        }
    }

    // 2026-06-18 v608: 상태 전환에 따른 알림 이메일 자동 발송 (fire-and-forget)
    //   접수됨/접수완료 → accepted, 발송완료/배송완료 → shipped. 그 외는 무시.
    let mailType = null;
    if (status === '접수됨' || status === '접수완료' || status === '결제완료') mailType = 'accepted';
    else if (status === '발송완료' || status === '배송완료') mailType = 'shipped';
    if (mailType) {
        for (const orderId of ids) {
            try { window._sendOrderMail && window._sendOrderMail(orderId, mailType); } catch(e) {}
        }
    }

    loadOrders();
};

// 2026-06-18 v608: 알림 메일 발송 헬퍼 — send-order-receipt edge function 호출.
//   언어는 함수가 orders.site_code 로 자동 판별. fire-and-forget (실패해도 운영 영향 X)
window._sendOrderMail = async function(orderId, type) {
    try {
        const r = await sb.functions.invoke('send-order-receipt', { body: { order_id: orderId, type } });
        if (r && r.data && r.data.ok) {
            console.log('[mail]', type, orderId, '→', r.data.email, '(' + r.data.lang + ')');
        } else if (r && r.error) {
            console.warn('[mail]', type, orderId, 'failed:', r.error?.message || r.error);
        } else if (r && r.data && r.data.error === 'no_email_available') {
            console.log('[mail] skip', type, orderId, '(no email)');
        }
    } catch (e) { console.warn('[mail]', type, orderId, e); }
};

// ★ 작품 판매 수익 정산: partner_settlements에서 pending 건 찾아 예치금 지급
async function processArtworkSettlement(orderId) {
    const { data: settlements } = await sb.from('partner_settlements')
        .select('*')
        .eq('order_id', orderId)
        .eq('settlement_status', 'pending');
    if (!settlements || settlements.length === 0) return;

    for (const s of settlements) {
        const commissionKRW = s.commission_amount || 0;
        if (commissionKRW <= 0 || !s.partner_id) continue;

        // 1. 파트너 예치금 증가
        const { data: pf } = await sb.from('profiles').select('deposit').eq('id', s.partner_id).single();
        if (!pf) continue;
        const newDeposit = (pf.deposit || 0) + commissionKRW;
        await sb.from('profiles').update({ deposit: newDeposit }).eq('id', s.partner_id);

        // 2. 거래 내역 기록
        await sb.from('wallet_logs').insert({
            user_id: s.partner_id,
            type: 'artwork_revenue',
            amount: commissionKRW,
            description: `작품 판매 수익 (주문: ${orderId}, 상품: ${s.item_code || ''})`
        });

        // 3. 정산 완료 처리
        await sb.from('partner_settlements').update({
            settlement_status: 'completed'
        }).eq('id', s.id);
    }
    console.log(`✅ 주문 ${orderId} 작품 정산 완료 (${settlements.length}건)`);
}

// [환불 헬퍼] 단건 환불 처리 — 여러 함수에서 공유
async function refundSingleOrder(id, reason = '관리자 취소') {
    const { data: order } = await sb.from('orders')
        .select('payment_method, toss_payment_key, total_amount, discount_amount, user_id, payment_status')
        .eq('id', id).single();
    if (!order) throw new Error('주문 조회 실패');

    const pm = (order.payment_method || '').toLowerCase();
    const isCard = pm.includes('카드') || pm.includes('card') || pm.includes('간편') || pm.includes('페이') || pm.includes('pay');
    const isStripe = pm.includes('stripe');
    const isDeposit = pm.includes('예치금');
    let newPaymentStatus = '환불완료';

    // PG 환불
    if ((isCard || isStripe) && order.toss_payment_key) {
        if (isStripe) {
            const { data, error } = await sb.functions.invoke('cancel-stripe-payment', {
                body: { session_id: order.toss_payment_key, cancelReason: reason }
            });
            if (error || (data && data.error)) throw new Error((data && data.error) || error?.message);
        } else {
            const { data, error } = await sb.functions.invoke('cancel-toss-payment', {
                body: { paymentKey: order.toss_payment_key, cancelReason: reason }
            });
            if (error || (data && data.error)) throw new Error((data && data.error) || error?.message);
        }
    } else if ((isCard || isStripe) && !order.toss_payment_key) {
        // 결제 시도 중 중단된 건 — PG 결제가 완료되지 않았으므로 환불 불필요
        newPaymentStatus = '환불완료';
    } else if (isDeposit && order.user_id) {
        const { data: pf } = await sb.from('profiles').select('deposit').eq('id', order.user_id).single();
        if (pf) {
            await sb.from('profiles').update({ deposit: (pf.deposit || 0) + (order.total_amount || 0) }).eq('id', order.user_id);
            await sb.from('wallet_logs').insert({
                user_id: order.user_id, type: 'refund_cancel',
                amount: order.total_amount || 0,
                description: `${reason} 환불 (주문번호: ${id})`
            });
        }
    } else {
        // 2026-07-14 (버그#9): 무통장(bank) — 실제 '입금완료'된 건만 환불이 필요하므로 환불대기.
        //   아직 입금 전(입금대기 등)이면 받은 돈이 없으니 바로 '환불완료' (환불대기 목록에는 입금완료 무통장/카드만 남게).
        const _bankPaidStatuses = ['입금완료', '입금확인', '입금확인됨', '결제완료', '승인완료', '구매확정'];
        const _bankPaid = _bankPaidStatuses.indexOf(order.payment_status || '') >= 0;
        newPaymentStatus = _bankPaid ? '환불대기' : '환불완료';
    }

    // 마일리지 복원
    if (order.discount_amount > 0 && order.user_id) {
        const { data: pf } = await sb.from('profiles').select('mileage').eq('id', order.user_id).single();
        if (pf) {
            await sb.from('profiles').update({ mileage: (pf.mileage || 0) + order.discount_amount }).eq('id', order.user_id);
            await sb.from('wallet_logs').insert({
                user_id: order.user_id, type: 'refund_mileage',
                amount: order.discount_amount,
                description: `${reason} 마일리지 복원 (주문번호: ${id})`
            });
        }
    }

    // 2026-06-18 v608: 환불 알림 메일 자동 발송 (fire-and-forget)
    //   환불완료 상태만 — '환불대기' 인 케이스는 실제 환불 안 됐으니 메일 X
    if (newPaymentStatus === '환불완료') {
        try { window._sendOrderMail && window._sendOrderMail(id, 'refund'); } catch(e) {}
    }

    return newPaymentStatus;
}

// [취소승인] 취소요청 탭에서 환불 처리
window.approveCancelSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건의 취소를 승인하고 환불을 진행하시겠습니까?`)) return;

    showLoading(true);
    let successCount = 0, failCount = 0;
    for (const id of ids) {
        try {
            const newPaymentStatus = await refundSingleOrder(id, '취소 승인');
            await sb.from('orders').update({ status: '취소됨', payment_status: newPaymentStatus }).eq('id', id);
            successCount++;
        } catch (e) {
            console.error(`Order ${id} refund error:`, e);
            await sb.from('orders').update({ status: '취소됨', payment_status: '환불실패' }).eq('id', id);
            failCount++;
        }
    }
    showLoading(false);
    showToast(`취소승인 완료: 성공 ${successCount}건${failCount > 0 ? `, 실패 ${failCount}건` : ''}`, failCount > 0 ? 'warn' : 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [취소거절] 취소요청을 접수됨으로 복원
window.rejectCancelSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건의 취소 요청을 거절하시겠습니까?\n주문이 '접수됨' 상태로 복원됩니다.`)) return;

    await sb.from('orders').update({ status: '접수됨' }).in('id', ids);
    showToast(`${ids.length}건 취소 거절 처리 완료`, 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [관리자 직접 취소] 선택된 주문을 관리자가 직접 취소 (카드=PG환불, 현금/무통장=상태만 변경)
window.adminCancelSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }

    // 선택 주문의 결제수단 확인
    const { data: orders } = await sb.from('orders')
        .select('id, payment_method, toss_payment_key, total_amount')
        .in('id', ids);

    let cardCount = 0, cashCount = 0;
    if (orders) {
        orders.forEach(o => {
            const pm = (o.payment_method || '').toLowerCase();
            if (pm.includes('카드') || pm.includes('card') || pm.includes('stripe')) cardCount++;
            else cashCount++;
        });
    }

    let msg = `주문취소를 누르면 카드사에 자동환불을 요청합니다.\n${ids.length}건의 주문을 취소하시겠습니까?`;
    if (cashCount > 0) msg += `\n\n💰 현금/무통장 ${cashCount}건은 별도 환불이 필요합니다.`;

    if (!confirm(msg)) return;

    showLoading(true);
    let successCount = 0, failCount = 0;
    for (const id of ids) {
        try {
            const newPaymentStatus = await refundSingleOrder(id, '관리자 직접 취소');
            await sb.from('orders').update({ status: '취소됨', payment_status: newPaymentStatus }).eq('id', id);
            successCount++;
        } catch (e) {
            console.error(`Order ${id} cancel error:`, e);
            // 카드 환불 실패 시
            await sb.from('orders').update({ status: '취소됨', payment_status: '환불실패' }).eq('id', id);
            failCount++;
        }
    }
    showLoading(false);

    let resultMsg = `주문취소 완료: 성공 ${successCount}건`;
    if (failCount > 0) resultMsg += `, 환불실패 ${failCount}건 (환불실패 탭에서 재시도)`;
    showToast(resultMsg, failCount > 0 ? 'warn' : 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [주문 복구] 취소된 주문을 입금완료 상태로 복구 (특수 관리자 전용)
window.restoreCanceledSelected = async () => {
    if (!_isPrivileged) { showToast("권한이 없습니다.", "error"); return; }
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    const opt = prompt(`${ids.length}건의 주문을 복구합니다.\n복구 상태 선택:\n1 = 입금완료 (status=결제완료, payment=입금완료)\n2 = 결제완료 (status=결제완료, payment=결제완료)\n3 = 칼선작업`, '1');
    if (!opt) return;
    let newStatus, newPayment;
    if (opt === '1') { newStatus = '결제완료'; newPayment = '입금완료'; }
    else if (opt === '2') { newStatus = '결제완료'; newPayment = '결제완료'; }
    else if (opt === '3') { newStatus = '칼선작업'; newPayment = '입금완료'; }
    else { showToast("잘못된 입력", "warn"); return; }

    showLoading(true);
    let ok = 0, ng = 0;
    const nowKst = new Date().toLocaleString('ko-KR', {timeZone:'Asia/Seoul'});
    for (const id of ids) {
        try {
            const { data: cur } = await sb.from('orders').select('admin_note').eq('id', id).maybeSingle();
            const note = (cur?.admin_note ? cur.admin_note + '\n' : '') + `[복구] ${nowKst} → ${newStatus}/${newPayment}`;
            const { error } = await sb.from('orders').update({ status: newStatus, payment_status: newPayment, admin_note: note }).eq('id', id);
            if (error) throw error;
            ok++;
        } catch (e) { console.error('restore', id, e); ng++; }
    }
    showLoading(false);
    showToast(`복구 완료: ${ok}건${ng?`, 실패 ${ng}`:''}`, ng?'warn':'success');
    loadOrders();
};

// [현금 환불완료] 무통장/현금 주문 — 관리자가 직접 송금 후 완료 처리 (PG 호출 없음)
window.completeCashRefundSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건을 현금 환불완료 처리하시겠습니까?\n(이미 고객에게 송금을 완료한 후 눌러주세요)`)) return;

    showLoading(true);
    let successCount = 0, failCount = 0;
    for (const id of ids) {
        try {
            // 마일리지 복원만 처리 (PG 환불 없음)
            // 2026-06-16: admin_note 도 select — 기존 메모(환불사유·계좌 등) 보존하고 [환불완료] 타임스탬프만 append.
            const { data: order } = await sb.from('orders').select('discount_amount, user_id, admin_note').eq('id', id).single();
            if (order && order.discount_amount > 0 && order.user_id) {
                const { data: pf } = await sb.from('profiles').select('mileage').eq('id', order.user_id).single();
                if (pf) {
                    await sb.from('profiles').update({ mileage: (pf.mileage || 0) + order.discount_amount }).eq('id', order.user_id);
                    await sb.from('wallet_logs').insert({
                        user_id: order.user_id, type: 'refund_mileage',
                        amount: order.discount_amount,
                        description: `현금 환불완료 마일리지 복원 (주문번호: ${id})`
                    });
                }
            }
            const _refundTime1 = new Date().toLocaleString('ko-KR', {timeZone:'Asia/Seoul'});
            const _prevNote1 = (order && order.admin_note) ? order.admin_note : '';
            await sb.from('orders').update({ status: '취소됨', payment_status: '환불완료', admin_note: (_prevNote1 ? _prevNote1 + '\n' : '') + '[환불완료] ' + _refundTime1 }).eq('id', id);
            successCount++;
        } catch (e) {
            console.error(`Order ${id} cash refund error:`, e);
            failCount++;
        }
    }
    showLoading(false);
    showToast(`현금 환불완료: ${successCount}건 처리${failCount > 0 ? `, 실패 ${failCount}건` : ''}`, failCount > 0 ? 'warn' : 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [환불 재시도] 환불실패 건 재처리
window.retryRefundSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건의 환불을 재시도하시겠습니까?`)) return;

    showLoading(true);
    let successCount = 0, failCount = 0;
    for (const id of ids) {
        try {
            const newPaymentStatus = await refundSingleOrder(id, '환불 재시도');
            await sb.from('orders').update({ payment_status: newPaymentStatus }).eq('id', id);
            successCount++;
        } catch (e) {
            console.error(`Order ${id} retry refund error:`, e);
            failCount++;
        }
    }
    showLoading(false);
    showToast(`환불 재시도: 성공 ${successCount}건${failCount > 0 ? `, 실패 ${failCount}건` : ''}`, failCount > 0 ? 'warn' : 'success');
    loadOrders();
};

// [본사승인] 환불대기 건에 대해 PG 환불 API 호출 (카드) 또는 상태만 변경 (현금)
window.approveRefundHQ = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건을 본사승인 처리하시겠습니까?\n(카드 결제건은 PG 환불이 자동 진행됩니다)`)) return;

    showLoading(true);
    let successCount = 0, failCount = 0;
    for (const id of ids) {
        try {
            const { data: order } = await sb.from('orders')
                .select('payment_status, payment_method, toss_payment_key, total_amount, user_id')
                .eq('id', id).single();
            if (!order || order.payment_status !== '환불대기') continue;

            const pm = (order.payment_method || '').toLowerCase();
            const isCard = pm.includes('카드') || pm.includes('card') || pm.includes('간편') || pm.includes('페이') || pm.includes('pay');
            const isStripe = pm.includes('stripe');

            // 카드/간편결제건: PG 환불 API 호출
            if ((isCard || isStripe) && order.toss_payment_key) {
                try {
                    if (isStripe) {
                        const { data, error } = await sb.functions.invoke('cancel-stripe-payment', {
                            body: { session_id: order.toss_payment_key, cancelReason: '본사승인 환불' }
                        });
                        if (error || (data && data.error)) throw new Error((data && data.error) || error?.message);
                    } else {
                        const { data, error } = await sb.functions.invoke('cancel-toss-payment', {
                            body: { paymentKey: order.toss_payment_key, cancelReason: '본사승인 환불' }
                        });
                        if (error || (data && data.error)) throw new Error((data && data.error) || error?.message);
                    }
                    // PG 취소 성공 → 바로 환불완료 + 마일리지 복원
                    if (order.discount_amount > 0 && order.user_id) {
                        try {
                            const { data: pf } = await sb.from('profiles').select('mileage').eq('id', order.user_id).single();
                            if (pf) {
                                await sb.from('profiles').update({ mileage: (pf.mileage || 0) + order.discount_amount }).eq('id', order.user_id);
                                await sb.from('wallet_logs').insert({
                                    user_id: order.user_id, type: 'refund_mileage',
                                    amount: order.discount_amount,
                                    description: `환불완료 마일리지 복원 (주문번호: ${id})`
                                });
                            }
                        } catch(me) { console.error('마일리지 복원 오류:', me); }
                    }
                    const _refundTime2 = new Date().toLocaleString('ko-KR', {timeZone:'Asia/Seoul'});
                    await sb.from('orders').update({ payment_status: '환불완료', status: '취소됨', admin_note: (order.admin_note ? order.admin_note + '\n' : '') + '[환불완료] ' + _refundTime2 }).eq('id', id);
                    successCount++;
                } catch (pgErr) {
                    console.error(`Order ${id} PG refund error:`, pgErr);
                    await sb.from('orders').update({ payment_status: '환불실패' }).eq('id', id);
                    failCount++;
                }
            } else {
                // 현금/무통장/예치금/기타: 본사승인 상태로 변경 (경리팀이 환불완료 별도 처리)
                await sb.from('orders').update({ payment_status: '본사승인' }).eq('id', id);
                successCount++;
            }
        } catch (e) {
            console.error(`Order ${id} approve error:`, e);
            failCount++;
        }
    }
    showLoading(false);
    showToast(`환불처리: ${successCount}건 완료${failCount > 0 ? `, 실패 ${failCount}건` : ''}`, failCount > 0 ? 'warn' : 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [환불완료] 본사승인 건에 대해 최종 환불완료 처리 + 마일리지 복원
window.completeRefundSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건을 환불완료 처리하시겠습니까?\n(경리팀 확인 후 눌러주세요)`)) return;

    showLoading(true);
    let successCount = 0, failCount = 0;
    for (const id of ids) {
        try {
            // 2026-06-16: admin_note 도 select — 기존 메모(환불사유·계좌·관리자 비고 등) 보존하고 [환불완료] 타임스탬프만 append.
            const { data: order } = await sb.from('orders')
                .select('payment_status, discount_amount, user_id, admin_note')
                .eq('id', id).single();
            if (!order || order.payment_status !== '본사승인') {
                showToast(`주문 ${id}: 본사승인 상태가 아닙니다.`, 'warn');
                continue;
            }

            // 마일리지 복원
            if (order.discount_amount > 0 && order.user_id) {
                const { data: pf } = await sb.from('profiles').select('mileage').eq('id', order.user_id).single();
                if (pf) {
                    await sb.from('profiles').update({ mileage: (pf.mileage || 0) + order.discount_amount }).eq('id', order.user_id);
                    await sb.from('wallet_logs').insert({
                        user_id: order.user_id, type: 'refund_mileage',
                        amount: order.discount_amount,
                        description: `환불완료 마일리지 복원 (주문번호: ${id})`
                    });
                }
            }

            const _refundTime3 = new Date().toLocaleString('ko-KR', {timeZone:'Asia/Seoul'});
            const _prevNote3 = order.admin_note || '';
            await sb.from('orders').update({ payment_status: '환불완료', admin_note: (_prevNote3 ? _prevNote3 + '\n' : '') + '[환불완료] ' + _refundTime3 }).eq('id', id);
            successCount++;
        } catch (e) {
            console.error(`Order ${id} complete refund error:`, e);
            failCount++;
        }
    }
    showLoading(false);
    showToast(`환불완료: ${successCount}건 처리${failCount > 0 ? `, 실패 ${failCount}건` : ''}`, failCount > 0 ? 'warn' : 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [환불거절] 환불대기 건을 접수됨+결제완료로 복원
window.rejectRefundSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건의 환불 요청을 거절하시겠습니까?\n주문이 '접수됨/결제완료' 상태로 복원됩니다.`)) return;

    showLoading(true);
    for (const id of ids) {
        try {
            const { data: order } = await sb.from('orders')
                .select('payment_status').eq('id', id).single();
            if (!order || order.payment_status !== '환불대기') continue;
            await sb.from('orders').update({ status: '접수됨', payment_status: '결제완료' }).eq('id', id);
        } catch (e) {
            console.error(`Order ${id} reject refund error:`, e);
        }
    }
    showLoading(false);
    showToast(`${ids.length}건 환불거절 처리 완료`, 'success');
    updateCancelReqBadge();
    loadOrders();
};

// [뱃지 카운트 업데이트] — 취소요청 + 입금대기
async function updateCancelReqBadge() {
    try {
        // 취소요청 카운트
        const { count: cancelCount } = await sb.from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('status', '취소요청');
        const badge = document.getElementById('cancelReqCount');
        if (badge) {
            badge.textContent = cancelCount || 0;
            badge.style.display = (cancelCount > 0) ? 'inline' : 'none';
        }
        // 입금대기 카운트
        const { count: depositCount } = await sb.from('orders')
            .select('id', { count: 'exact', head: true })
            .in('status', ['접수됨', '파일처리중', '접수대기', '제작준비'])
            .not('payment_status', 'in', '("결제완료","입금확인")');
        const dBadge = document.getElementById('depositWaitCount');
        if (dBadge) {
            dBadge.textContent = depositCount || 0;
            dBadge.style.display = (depositCount > 0) ? 'inline' : 'none';
        }
        // 환불대기 카운트 (환불대기 + 본사승인)
        const { count: refundWaitCount } = await sb.from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('status', '취소됨')
            .in('payment_status', ['환불대기', '본사승인']);
        const rwBadge = document.getElementById('refundWaitCount');
        if (rwBadge) {
            rwBadge.textContent = refundWaitCount || 0;
            rwBadge.style.display = (refundWaitCount > 0) ? 'inline' : 'none';
        }
    } catch (e) { /* ignore */ }
}
window.updateCancelReqBadge = updateCancelReqBadge;

// [일괄 입금처리] 입금대기 탭에서 사용
// 2026-06-11: 디자인 마켓 의뢰 결제 자동 연동 헬퍼
//   주문이 결제완료 처리될 때 호출. orders.items[0].design_bid_id 또는 design_bids.paid_order_id 매칭으로
//   design_bids.payment_status 를 'paid' 로 동시 업데이트 → 디자이너가 즉시 정산 신청 가능.
//   리턴: { matched: boolean, bidId: string|null }
async function _markDesignBidPaidIfLinked(orderId) {
    try {
        // 1) items[N] 에서 design_bid_id 또는 _designBidId 매칭 (양쪽 필드 호환)
        const { data: ord } = await sb.from('orders').select('items').eq('id', orderId).maybeSingle();
        let bidId = null;
        if (ord && Array.isArray(ord.items)) {
            for (const it of ord.items) {
                const _bid = it && (it._designBidId || it.design_bid_id);
                if (_bid) { bidId = _bid; break; }
            }
        }
        if (bidId) {
            const { error } = await sb.from('design_bids').update({ payment_status: 'paid' }).eq('id', bidId);
            if (!error) return { matched: true, bidId };
        }
        // 2) paid_order_id 기준 fallback 매칭 (items 누락된 옛 데이터 대비)
        const { data: bidRow } = await sb.from('design_bids')
            .select('id, payment_status')
            .eq('paid_order_id', orderId)
            .in('payment_status', ['bank_pending', 'pending'])
            .maybeSingle();
        if (bidRow && bidRow.id) {
            const { error: e2 } = await sb.from('design_bids').update({ payment_status: 'paid' }).eq('id', bidRow.id);
            if (!e2) return { matched: true, bidId: bidRow.id };
        }
        return { matched: false, bidId: null };
    } catch(e) {
        console.warn('[design_bids 연동] 실패:', e);
        return { matched: false, bidId: null };
    }
}
window._markDesignBidPaidIfLinked = _markDesignBidPaidIfLinked;

window.confirmDepositSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if (!confirm(`${ids.length}건을 입금처리 하시겠습니까?`)) return;
    let _designBidsPaid = 0;
    for (const id of ids) {
        await sb.from('orders').update({ payment_status: '결제완료' }).eq('id', id);
        await creditReferralBonus(id);
        const r = await _markDesignBidPaidIfLinked(id);
        if (r.matched) _designBidsPaid++;
    }
    const _extraMsg = _designBidsPaid > 0 ? ` (디자인 마켓 ${_designBidsPaid}건 동시 결제완료)` : '';
    showToast(`${ids.length}건 입금처리 완료${_extraMsg}`, 'success');
    loadOrders();
};

// ★ 공통 모달 — 사유 입력 팝업
function _showReasonModal(title, emoji, placeholder, btnText, btnColor) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:20000;display:flex;align-items:center;justify-content:center;';
        overlay.innerHTML = `
            <div style="background:#fff;border-radius:16px;padding:28px;width:440px;max-width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
                <h3 style="margin:0 0 6px;font-size:18px;">${emoji} ${title}</h3>
                <p style="margin:0 0 16px;font-size:13px;color:#64748b;">고객에게 전달할 메시지를 입력해주세요.</p>
                <textarea id="_reasonInput" rows="3" placeholder="${placeholder}" style="width:100%;box-sizing:border-box;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px;font-size:14px;resize:vertical;outline:none;font-family:inherit;" onfocus="this.style.borderColor='#6366f1'" onblur="this.style.borderColor='#e2e8f0'"></textarea>
                <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;">
                    <button onclick="this.closest('div[style]').parentElement.remove();window._reasonResolve(null);" style="padding:10px 20px;border:1px solid #e2e8f0;background:#fff;border-radius:8px;cursor:pointer;font-size:13px;color:#64748b;">닫기</button>
                    <button onclick="window._reasonResolve(document.getElementById('_reasonInput').value);this.closest('div[style]').parentElement.remove();" style="padding:10px 20px;border:none;background:${btnColor};color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:bold;">${btnText}</button>
                </div>
            </div>`;
        document.body.appendChild(overlay);
        window._reasonResolve = resolve;
        document.getElementById('_reasonInput').focus();
    });
}

// ★ 고객 메시지 전송 헬퍼
// 2026-07-16: order_id / kind / 번역본(ja·en) 을 함께 저장할 수 있도록 확장.
//   opts 없이 호출하는 기존 호출부(주문취소 등)는 그대로 동작.
async function _sendCustomerMessage(orderId, msgContent, opts) {
    try {
        const { data: order, error: oErr } = await sb.from('orders').select('user_id').eq('id', orderId).single();
        if (oErr) { console.warn('주문 조회 실패:', oErr.message); return false; }
        if (!order?.user_id) return false;   // 비회원 주문 — 팝업으로 알릴 대상이 없음
        const row = {
            user_id: order.user_id,
            sender: 'admin',
            content: msgContent,
            is_read: false
        };
        if (opts) {
            if (opts.orderId) row.order_id = Number(opts.orderId);
            if (opts.kind) row.kind = opts.kind;
            if (opts.contentJa) row.content_ja = opts.contentJa;
            if (opts.contentEn) row.content_en = opts.contentEn;
        }
        const { error: iErr } = await sb.from('messages').insert(row);
        if (iErr) { console.warn('메시지 저장 실패:', iErr.message); return false; }
        return true;
    } catch(e) { console.warn('알림 발송 실패:', e); return false; }
}

// 2026-07-16: [주문에러] 전용 모달 — 유형(파일에러/일반) 라디오 + 사유.
//   _showReasonModal 은 textarea 하나뿐이고 닫기 로직이 DOM 위치에 결합돼 있어 확장 불가 → 별도 작성.
//   반환: { kind, msg } | null
function _showOrderErrorModal(count) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:20000;display:flex;align-items:center;justify-content:center;';
        overlay.innerHTML = `
            <div style="background:#fff;border-radius:16px;padding:28px;width:480px;max-width:92%;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
                <h3 style="margin:0 0 6px;font-size:18px;">⚠️ 주문에러 알림 (${count}건)</h3>
                <p style="margin:0 0 16px;font-size:13px;color:#64748b;">고객이 접속하면 팝업으로 표시됩니다. <b>한국어로 적으면 일본·영어권 고객에게는 자동 번역</b>되어 전달됩니다.</p>
                <div style="display:flex;gap:8px;margin-bottom:14px;">
                    <label style="flex:1;display:flex;align-items:center;gap:7px;padding:11px 12px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;font-size:13px;">
                        <input type="radio" name="_oeKind" value="file_error" checked style="margin:0;">
                        <span>파일에러 <span style="color:#64748b;font-size:11.5px;">— 재접수 버튼 표시</span></span>
                    </label>
                    <label style="flex:1;display:flex;align-items:center;gap:7px;padding:11px 12px;border:1.5px solid #e2e8f0;border-radius:10px;cursor:pointer;font-size:13px;">
                        <input type="radio" name="_oeKind" value="order_error" style="margin:0;">
                        <span>일반 주문에러</span>
                    </label>
                </div>
                <textarea id="_oeInput" rows="4" placeholder="예: 홀로그램박은 별색 레이어가 필요합니다. 별색 데이터(일러스트 또는 PDF)를 다시 올려주세요." style="width:100%;box-sizing:border-box;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px;font-size:14px;resize:vertical;outline:none;font-family:inherit;" onfocus="this.style.borderColor='#6366f1'" onblur="this.style.borderColor='#e2e8f0'"></textarea>
                <div style="font-size:11.5px;color:#94a3b8;margin-top:7px;">파일에러는 고객이 파일을 다시 올릴 때까지 접속할 때마다 다시 표시됩니다.</div>
                <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;">
                    <button id="_oeCancel" style="padding:10px 20px;border:1px solid #e2e8f0;background:#fff;border-radius:8px;cursor:pointer;font-size:13px;color:#64748b;">닫기</button>
                    <button id="_oeSend" style="padding:10px 20px;border:none;background:#f59e0b;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:bold;">주문에러 전송</button>
                </div>
            </div>`;
        document.body.appendChild(overlay);
        const done = (val) => { overlay.remove(); resolve(val); };
        overlay.querySelector('#_oeCancel').onclick = () => done(null);
        overlay.querySelector('#_oeSend').onclick = () => {
            const kind = (overlay.querySelector('input[name="_oeKind"]:checked') || {}).value || 'file_error';
            done({ kind: kind, msg: overlay.querySelector('#_oeInput').value });
        };
        overlay.querySelector('#_oeInput').focus();
    });
}

// 2026-07-16: 한국어 원문 → ja/en 배치 번역.
//   translate 엣지 함수는 실패해도 HTTP 200 이라 res.error 가 null → data.error 를 직접 확인해야 함.
//   실패 시 한국어 그대로 폴백 (알림이 아예 안 가는 것보다 나음).
async function _translateForCustomer(text) {
    try {
        const res = await sb.functions.invoke('translate', {
            body: { text: text, sourceLang: 'kr', targetLangs: ['ja', 'en'] }
        });
        const d = res && res.data;
        if (res.error || !d || d.error || !d.translations) {
            console.warn('[주문에러] 번역 실패 — 한국어로 발송:', (res && res.error) || (d && d.error));
            return { ja: '', en: '' };
        }
        return { ja: d.translations.ja || '', en: d.translations.en || '' };
    } catch (e) {
        console.warn('[주문에러] 번역 예외 — 한국어로 발송:', e);
        return { ja: '', en: '' };
    }
}

// [주문취소] 입금대기 탭 — 결제 취소 + 고객 메시지
window.cancelDepositSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }

    const reason = await _showReasonModal(
        `주문 취소 (${ids.length}건)`, '🚫',
        '예: 입금 미확인으로 자동 취소되었습니다.',
        '주문취소 + 환불처리', '#ef4444'
    );
    if (reason === null) return;

    const cancelMsg = reason.trim() || '주문이 취소되었습니다.';
    let successCount = 0, failCount = 0;

    for (const id of ids) {
        try {
            // PG 결제건이면 자동 환불
            const newPaymentStatus = await refundSingleOrder(id, cancelMsg);
            await sb.from('orders').update({
                status: '취소됨',
                payment_status: newPaymentStatus,
                admin_note: cancelMsg
            }).eq('id', id);
            await _sendCustomerMessage(id, `[주문취소] 주문번호 ${id}\n${cancelMsg}`);
            successCount++;
        } catch(e) {
            console.error(`Order ${id} cancel error:`, e);
            // 결제 환불 실패해도 주문은 취소 처리
            await sb.from('orders').update({
                status: '취소됨',
                payment_status: '주문취소',
                admin_note: cancelMsg
            }).eq('id', id);
            await _sendCustomerMessage(id, `[주문취소] 주문번호 ${id}\n${cancelMsg}`);
            failCount++;
        }
    }
    showToast(`${successCount}건 취소완료${failCount > 0 ? `, ${failCount}건 환불실패(수동처리 필요)` : ''}`, failCount > 0 ? 'warn' : 'success');
    loadOrders();
    updateCancelReqBadge();
};

// [주문에러] 주문 취소 없이 고객에게 오류 메시지만 전송 → 고객 접속 시 팝업 (order-error-popup.js)
// 2026-07-16: 기존 [파일에러] 를 흡수. 유형(파일에러/일반) 선택 + 한국어 원문 자동 번역(ja/en) 저장.
//   파일에러는 팝업에 '파일 다시 접수' 버튼이 뜨고, 재접수 전까진 접속할 때마다 다시 표시된다.
window.sendOrderErrorSelected = async () => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if (ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }

    const r = await _showOrderErrorModal(ids.length);
    if (r === null) return;

    const kind = r.kind || 'file_error';
    const isFile = kind === 'file_error';
    const errorMsg = (r.msg || '').trim()
        || (isFile ? '업로드하신 파일에 문제가 있습니다. 확인 후 다시 업로드해주세요.'
                   : '주문 내용에 확인이 필요한 부분이 있습니다.');

    // 번역은 메시지가 동일하므로 건수와 무관하게 1회만 호출
    showToast('번역 중...', 'info');
    const tr = await _translateForCustomer(errorMsg);

    const tag = isFile ? '파일에러' : '주문에러';
    let ok = 0, noUser = 0;
    for (const id of ids) {
        try {
            // admin_note 에 기록 (직원이 이력 확인)
            const { data: existing } = await sb.from('orders').select('admin_note').eq('id', id).single();
            const prevNote = existing?.admin_note || '';
            const line = `[${tag}] ${errorMsg}`;
            await sb.from('orders').update({ admin_note: prevNote ? `${prevNote}\n${line}` : line }).eq('id', id);

            const sent = await _sendCustomerMessage(id, errorMsg, {
                orderId: id, kind: kind, contentJa: tr.ja, contentEn: tr.en
            });
            if (sent) ok++; else noUser++;
        } catch(e) { console.warn('주문에러 처리 실패:', id, e); }
    }
    if (noUser > 0) {
        showToast(`${ok}건 전송 완료 · ${noUser}건은 비회원 주문이라 팝업 알림 불가 (전화 필요)`, 'warn');
    } else {
        showToast(`${ok}건 주문에러 알림 전송 완료`, 'success');
    }
    loadOrders();
};
// 기존 이름 alias — 다른 호출부 보호
window.sendFileErrorSelected = () => window.sendOrderErrorSelected();

// admin_note 마커 추출/병합 헬퍼 (사용자에게는 보이지 않게 분리)
function _splitAdminNote(raw) {
    const text = raw || '';
    const markerRegexes = [
        /\[SHIPPING:[^\]]*\]\s*\n?/g,
        /##CONTACT_REQ##[^\n]*\n?/g,
        /##CONTACT_DONE##[^\n]*\n?/g,
        /\[고객지정\][^\n]*\n?/g,
        /\[환불완료\][^\n]*\n?/g,
        /\[LOCK:[^\]]+\]\s*\n?/g
    ];
    const markers = [];
    let body = text;
    markerRegexes.forEach(re => {
        const matches = body.match(re);
        if (matches) markers.push(...matches.map(m => m.replace(/\n+$/, '')));
        body = body.replace(re, '');
    });
    return { markers: markers.join('\n'), body: body.trim() };
}
function _mergeAdminNote(markers, body) {
    return [markers, body].filter(s => s && s.trim()).join('\n');
}

// ★ 주문 메모 열기/수정
window.openOrderMemo = async (orderId) => {
    const { data: order } = await sb.from('orders').select('admin_note, id').eq('id', orderId).single();
    const { markers, body } = _splitAdminNote(order?.admin_note);
    window._memoMarkers = markers; // 저장 시 다시 합칠 마커
    window._memoOrderId = orderId;

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.4);z-index:20000;display:flex;align-items:center;justify-content:center;';
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
    const markerHint = markers ? `<div style="margin-top:8px;font-size:11px;color:#94a3b8;background:#f8fafc;border-radius:6px;padding:6px 8px;">⚙️ 시스템 데이터(배송비/고객소통/잠금 등)는 자동 보존됩니다.</div>` : '';
    overlay.innerHTML = `
        <div style="background:#fff;border-radius:16px;padding:24px;width:420px;max-width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.3);" onclick="event.stopPropagation()">
            <h3 style="margin:0 0 4px;font-size:16px;">📝 주문 메모 (${orderId})</h3>
            <p style="margin:0 0 12px;font-size:12px;color:#94a3b8;">관리자/스태프 간 공유 메모</p>
            <textarea id="_memoInput" rows="5" placeholder="메모를 입력하세요" style="width:100%;box-sizing:border-box;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px;font-size:14px;resize:vertical;outline:none;font-family:inherit;" onfocus="this.style.borderColor='#6366f1'" onblur="this.style.borderColor='#e2e8f0'">${body.replace(/</g,'&lt;')}</textarea>
            ${markerHint}
            <div style="display:flex;gap:8px;margin-top:12px;justify-content:space-between;">
                <button onclick="window._deleteMemoBody('${orderId}', this)" style="padding:8px 16px;border:1px solid #fca5a5;background:#fff;border-radius:8px;cursor:pointer;font-size:12px;color:#ef4444;">삭제</button>
                <div style="display:flex;gap:8px;">
                    <button onclick="this.closest('div[style*=fixed]').remove();" style="padding:8px 16px;border:1px solid #e2e8f0;background:#fff;border-radius:8px;cursor:pointer;font-size:12px;color:#64748b;">닫기</button>
                    <button onclick="window._saveMemoBody('${orderId}', this)" style="padding:8px 16px;border:none;background:#6366f1;color:#fff;border-radius:8px;cursor:pointer;font-size:12px;font-weight:bold;">저장</button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    const ta = document.getElementById('_memoInput');
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
};
window._saveMemoBody = async (orderId, btn) => {
    const v = document.getElementById('_memoInput').value;
    const merged = _mergeAdminNote(window._memoMarkers || '', v);
    await sb.from('orders').update({ admin_note: merged || null }).eq('id', orderId);
    showToast('메모 저장됨', 'success');
    btn.closest('div[style*=fixed]').remove();
    if (window.loadOrders) loadOrders();
};
window._deleteMemoBody = async (orderId, btn) => {
    // 사용자 메모만 비우고 마커는 유지
    const merged = _mergeAdminNote(window._memoMarkers || '', '');
    await sb.from('orders').update({ admin_note: merged || null }).eq('id', orderId);
    showToast('메모 삭제됨', 'success');
    btn.closest('div[style*=fixed]').remove();
    if (window.loadOrders) loadOrders();
};

window.deleteOrdersSelected = async (force) => {
    const ids = Array.from(document.querySelectorAll('.row-chk:checked')).map(c => c.value);
    if(ids.length === 0) { showToast("선택된 주문이 없습니다.", "warn"); return; }
    if(!confirm(`${ids.length}건의 주문을 삭제하시겠습니까?`)) return;
    try {
        // 외래키 참조 테이블 먼저 삭제
        for (const id of ids) {
            await sb.from('order_items').delete().eq('order_id', id).then(() => {});
            await sb.from('partner_settlements').delete().eq('order_id', id).then(() => {});
            // 스토리지 파일 삭제 시도
            try {
                const { data: files } = await sb.storage.from('orders').list(`${id}`);
                if (files && files.length > 0) {
                    const paths = files.map(f => `${id}/${f.name}`);
                    await sb.storage.from('orders').remove(paths);
                }
            } catch(e) {}
        }
        const { error } = await sb.from('orders').delete().in('id', ids);
        if (error) {
            console.error('주문 삭제 실패:', error);
            showToast(`삭제 실패: ${error.message}`, 'error');
        } else {
            showToast(`${ids.length}건 삭제 완료`, 'success');
        }
    } catch(e) {
        console.error('삭제 오류:', e);
        showToast('삭제 중 오류가 발생했습니다.', 'error');
    }
    loadOrders();
};

// [파일 관리]
window.openFileModal = async (id) => {
    currentMgrOrderId = id;
    const { data } = await sb.from('orders').select('files').eq('id', id).single();
    currentMgrFiles = (data?.files || []).filter(f => f.type !== '_error_log');
    renderFileList();
    document.getElementById('fileManagerModal').style.display = 'flex';
};
window.closeFileModal = () => document.getElementById('fileManagerModal').style.display = 'none';

function renderFileList() {
    const list = document.getElementById('fileMgrList');
    list.innerHTML = currentMgrFiles.map((f, i) => {
        const isCutline = f.type === 'cutline';
        const isTplSvg = f.type === 'template_svg';
        // 2026-06-16: PDF 칼선은 embed 로 미리보기 (image 아님). isImage 는 raster image 만.
        // 2026-06-19 v623: SVG 도 inline 미리보기 가능 (Storage 가 CORS 허용 시).
        const isImage = f.url && f.url.match(/\.(png|jpg|jpeg|webp)(\?|$)/i);
        const isSvg = f.url && /\.svg(\?|$)/i.test(f.url);
        const icon = isCutline ? '✂️' : isTplSvg ? '🎨' : f.type === 'customer_file' ? '📎' : f.type === 'order_sheet' ? '📋' : f.type === 'quotation' ? '💰' : '📄';
        const badge = isCutline
            ? '<span style="background:#ef4444;color:#fff;font-size:9px;padding:1px 5px;border-radius:3px;margin-left:4px;">칼선</span>'
            : isTplSvg
                ? '<span style="background:#7c3aed;color:#fff;font-size:9px;padding:1px 5px;border-radius:3px;margin-left:4px;">디자인 SVG · 아웃라인</span>'
                : '';
        const preview = isImage ? `<div style="margin:4px 0;"><img src="${f.url}" style="max-width:120px;max-height:80px;border:1px solid #e2e8f0;border-radius:4px;cursor:pointer;" onclick="window.open('${f.url}','_blank')"></div>` : '';
        return `<div class="file-item-row" style="flex-direction:column;align-items:flex-start;">
            <div style="display:flex;align-items:center;width:100%;justify-content:space-between;">
                <a href="${f.url}" target="_blank">${icon} ${f.name}${badge}</a>
                <button class="btn btn-danger btn-sm" onclick="deleteFileFromOrder(${i})">삭제</button>
            </div>
            ${preview}
        </div>`;
    }).join('') || '<div style="padding:10px; text-align:center;">파일 없음</div>';
}

window.uploadFileToOrder = async () => {
    const input = document.getElementById('fileMgrInput');
    if(!input.files[0]) return;
    const file = input.files[0];
    const path = `orders/${currentMgrOrderId}/${Date.now()}_${file.name}`;
    await sb.storage.from('orders').upload(path, file);
    const { data } = sb.storage.from('orders').getPublicUrl(path);
    currentMgrFiles.push({ name: file.name, url: data.publicUrl, type: 'admin_added' });
    await sb.from('orders').update({ files: currentMgrFiles }).eq('id', currentMgrOrderId);
    renderFileList();
    input.value = '';
};

window.deleteFileFromOrder = async (idx) => {
    if(!confirm('삭제하시겠습니까?')) return;
    currentMgrFiles.splice(idx, 1);
    await sb.from('orders').update({ files: currentMgrFiles }).eq('id', currentMgrOrderId);
    renderFileList();
};

window.uploadFileDirect = async (orderId, input) => {
    if(!input.files[0]) return;
    const file = input.files[0];
    const { data: order } = await sb.from('orders').select('files').eq('id', orderId).single();
    const files = order.files || [];
    
    const path = `orders/${orderId}/${Date.now()}_${file.name}`;
    await sb.storage.from('orders').upload(path, file);
    const { data: urlData } = sb.storage.from('orders').getPublicUrl(path);
    
    files.push({ name: file.name, url: urlData.publicUrl, type: 'admin_added' });
    await sb.from('orders').update({ files }).eq('id', orderId);
    showToast('업로드 완료', "success");
    loadOrders();
};

// ================================================================
// [문서 복구] 견적서/작업지시서 재생성 (옵션+이미지 포함 완전판)
// ================================================================
async function loadJsPDF() {
    if (window.jspdf) return;
    await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
    });
}

let _rcFontCache = null;
const _FONT_NAME = 'NanumGothic';
async function _rcLoadFont(doc) {
    if (!_rcFontCache) {
        const res = await fetch('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf', { mode: 'cors' });
        _rcFontCache = await res.arrayBuffer();
    }
    const bytes = new Uint8Array(_rcFontCache);
    let bin = ''; for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
    if (!doc.existsFileInVFS(_FONT_NAME + '.ttf')) {
        doc.addFileToVFS(_FONT_NAME + '.ttf', window.btoa(bin));
        doc.addFont(_FONT_NAME + '.ttf', _FONT_NAME, 'normal');
        doc.addFont(_FONT_NAME + '.ttf', _FONT_NAME, 'bold');
    }
    doc.setFont(_FONT_NAME);
}

function _dt(doc, text, x, y, opts = {}, color = '#000000') {
    if (!text) return;
    const hex = color.replace('#', '');
    doc.setTextColor(parseInt(hex.substring(0,2),16), parseInt(hex.substring(2,4),16), parseInt(hex.substring(4,6),16));
    doc.setFont(_FONT_NAME, opts.weight || 'normal');
    if (opts.fontSize) doc.setFontSize(opts.fontSize);
    doc.text(String(text), x, y, opts);
}

function _dc(doc, x, y, w, h, text, align = 'center', fontSize = 9, isHeader = false) {
    doc.setFontSize(fontSize);
    if (isHeader) { doc.setFillColor(240,240,240); doc.rect(x,y,w,h,'F'); }
    doc.setDrawColor(0); doc.setLineWidth(0.1); doc.rect(x,y,w,h);
    doc.setTextColor(0,0,0); doc.setFont(_FONT_NAME, isHeader ? 'bold' : 'normal');
    const tx = align==='left' ? x+2 : (align==='right' ? x+w-2 : x+w/2);
    if (Array.isArray(text)) {
        const totalH = (text.length-1) * fontSize * 0.45 * 1.15;
        doc.text(text, tx, y+(h/2)-(totalH/2)+(fontSize/3.5), { align, lineHeightFactor:1.15 });
    } else {
        doc.text(String(text), tx, y+(h/2)+(fontSize/3.5), { align, maxWidth: w-4 });
    }
}

// 이미지 URL → dataURL 변환 (CORS 안전)
function _rcLoadImage(url, timeoutMs = 10000) {
    return new Promise(resolve => {
        if (!url) return resolve(null);
        const timer = setTimeout(() => resolve(null), timeoutMs);
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            clearTimeout(timer);
            try {
                let w = img.width, h = img.height;
                const MAX = 1500;
                if (w > MAX || h > MAX) {
                    if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
                    else { w = Math.round(w * MAX / h); h = MAX; }
                }
                const c = document.createElement('canvas'); c.width = w; c.height = h;
                c.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(c.toDataURL('image/jpeg', 0.85));
            } catch(e) { resolve(null); }
        };
        img.onerror = () => { clearTimeout(timer); resolve(null); };
        img.src = url;
    });
}

// addon DB 로드 (관리자 페이지용)
let _rcAddonDB = null;
async function _rcLoadAddons() {
    if (_rcAddonDB) return _rcAddonDB;
    const { data } = await sb.from('addons').select('*');
    _rcAddonDB = {};
    if (data) data.forEach(a => { _rcAddonDB[a.code] = a; });
    return _rcAddonDB;
}

// ───── 견적서 (옵션 포함) ─────
//   2026-10-07(#58 정미선): opts.title / opts.footer 로 거래명세서도 같은 양식으로 출력.
async function generateRecoveryQuotation(order, addonDB, opts) {
    opts = opts || {};
    const _title = opts.title || '견 적 서';
    const _footer = opts.footer || '위와 같이 청구(영수)합니다.';
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation:'p', unit:'mm', format:'a4' });
    await _rcLoadFont(doc);

    doc.setFontSize(26);
    _dt(doc, _title, 105, 22, { align:'center', weight:'bold' });
    doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(15,28,195,28);

    doc.setFontSize(10);
    _dt(doc, '[ 수신자 ]', 15, 35);
    _dt(doc, `성   명 :  ${order.manager_name||'-'}`, 15, 43);
    _dt(doc, `연 락 처 :  ${order.phone||'-'}`, 15, 49);
    _dt(doc, `주   소 :  ${order.address||'-'}`, 15, 55, { maxWidth:85 });

    const pL = ['등록번호','상      호','대      표','주      소','업      태','연 락 처'];
    const pV = ['470-81-02808','(주)카멜레온프린팅','조재호','경기 화성시 우정읍 한말길 72-2','제조업 / 서비스업','031-366-1984'];
    pL.forEach((l,i) => {
        _dc(doc, 105, 32+i*7, 20, 7, l, 'center', 9, true);
        _dc(doc, 125, 32+i*7, 70, 7, pV[i], 'left', 9, false);
    });

    // 직인
    try {
        const sr = await fetch('https://gdadmin.signmini.com/data/etc/stampImage');
        const sb2 = await sr.blob();
        const sd = await new Promise(r => { const rd = new FileReader(); rd.onloadend = () => r(rd.result); rd.readAsDataURL(sb2); });
        if (sd) doc.addImage(sd, 'PNG', 170, 40, 14, 14);
    } catch(e){}

    let y = 85;
    const cols = [8,45,47,16,28,36];
    ['No','품목명','규격/옵션','수량','단가','금액'].forEach((h,i) => {
        let cx = 15; for(let j=0;j<i;j++) cx+=cols[j];
        _dc(doc, cx, y, cols[i], 8, h, 'center', 10, true);
    });
    y += 8;

    let totalAmt = 0, no = 1;
    (order.items||[]).forEach(item => {
        if (!item.product) return;
        let pName = item.product.name || '-';
        if (item.wallCount && item.wallCount > 1) pName += ` (${item.wallCount}벽)`;
        else if (item.pageCount && item.pageCount > 1) pName += ` (${item.pageCount}면)`;

        const price = item.product.price || 0;
        const qty = item.qty || 1;
        const pTotal = price * qty;
        totalAmt += pTotal;

        const wMm = item.product.w_mm || item.product.width_mm || 0;
        const hMm = item.product.h_mm || item.product.height_mm || 0;
        const optLabel = (wMm && hMm) ? `${Math.round(wMm)}x${Math.round(hMm)}mm` : '기본 사양';

        const split = doc.splitTextToSize(pName, cols[1]-4);
        const rh = Math.max(8, 4 + split.length * 5);
        let cx = 15;
        _dc(doc, cx, y, cols[0], rh, String(no++), 'center'); cx+=cols[0];
        _dc(doc, cx, y, cols[1], rh, split, 'left'); cx+=cols[1];
        _dc(doc, cx, y, cols[2], rh, optLabel, 'left'); cx+=cols[2];
        _dc(doc, cx, y, cols[3], rh, String(qty), 'center'); cx+=cols[3];
        _dc(doc, cx, y, cols[4], rh, price.toLocaleString(), 'right'); cx+=cols[4];
        _dc(doc, cx, y, cols[5], rh, pTotal.toLocaleString(), 'right');
        y += rh;
        if (y > 260) { doc.addPage(); y = 20; }

        // ★ 옵션(addon) 렌더링
        if (item.selectedAddons) {
            Object.values(item.selectedAddons).forEach(code => {
                const add = addonDB[code]; if (!add) return;
                const uQty = (item.addonQuantities && item.addonQuantities[code]) || 1;
                const addPrice = add.price || 0;
                const aTotal = addPrice * uQty;
                totalAmt += aTotal;
                const addName = '└ ' + (add.display_name || add.name || code);
                const splitA = doc.splitTextToSize(addName, cols[1]-4);
                const ah = Math.max(8, 4 + splitA.length * 5);
                cx = 15;
                _dc(doc, cx, y, cols[0], ah, '', 'center'); cx+=cols[0];
                _dc(doc, cx, y, cols[1], ah, splitA, 'left', 8); cx+=cols[1];
                _dc(doc, cx, y, cols[2], ah, '추가 옵션', 'left', 8); cx+=cols[2];
                _dc(doc, cx, y, cols[3], ah, String(uQty), 'center'); cx+=cols[3];
                _dc(doc, cx, y, cols[4], ah, addPrice.toLocaleString(), 'right'); cx+=cols[4];
                _dc(doc, cx, y, cols[5], ah, aTotal.toLocaleString(), 'right');
                y += ah;
                if (y > 260) { doc.addPage(); y = 20; }
            });
        }
    });

    y += 5;
    const discount = order.discount_amount || 0;
    // ★ DB의 total_amount를 사용 (배송비 포함된 정확한 금액)
    const finalAmt = order.total_amount || (totalAmt - discount);
    const shippingFee = Math.max(0, finalAmt - totalAmt + discount);
    const vat = Math.floor(finalAmt / 11);
    const supply = finalAmt - vat;

    _dt(doc, '공급가액 :', 105, y+5, {align:'right'}); _dt(doc, supply.toLocaleString()+'원', 195, y+5, {align:'right'}); y+=6;
    _dt(doc, '부 가 세 :', 105, y+5, {align:'right'}); _dt(doc, vat.toLocaleString()+'원', 195, y+5, {align:'right'}); y+=6;
    if (discount > 0) {
        _dt(doc, '할인/마일리지 :', 105, y+5, {align:'right'}, '#ff0000');
        _dt(doc, '-'+discount.toLocaleString()+'원', 195, y+5, {align:'right'}, '#ff0000'); y+=6;
    }
    if (shippingFee > 0) {
        _dt(doc, '비수도권 추가 배송비 :', 105, y+5, {align:'right'});
        _dt(doc, '+'+shippingFee.toLocaleString()+'원', 195, y+5, {align:'right'}); y+=6;
    }
    y+=2; doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(85,y,195,y); y+=8;
    _dt(doc, '합계금액 (VAT포함)', 105, y, {align:'right', weight:'bold'});
    doc.setFontSize(14);
    _dt(doc, finalAmt.toLocaleString()+'원', 195, y, {align:'right', weight:'bold'}, '#1a237e');
    doc.setFontSize(10);
    _dt(doc, _footer, 105, 250, {align:'center'});
    _dt(doc, new Date(order.created_at||Date.now()).toLocaleDateString(), 105, 262, {align:'center'});
    return doc.output('blob');
}

// 2026-10-07(#58 정미선): 통합주문관리 — 주문별 견적서/거래명세서 출력(새 탭 열기 → 인쇄/저장)
window.printOrderDoc = async function (orderId, kind) {
    try {
        showLoading(true);
        const { data: order } = await sb.from('orders')
            .select('id, manager_name, phone, address, request_note, delivery_target_date, created_at, items, total_amount, discount_amount, site_code')
            .eq('id', orderId).single();
        if (!order) { showToast('주문을 찾을 수 없습니다.', 'error'); return; }
        const { data: addons } = await sb.from('admin_addons').select('code, name, name_kr, name_jp, display_name, price');
        const addonDB = {};
        if (addons) addons.forEach(a => addonDB[a.code] = a);
        await loadJsPDF();
        const opts = (kind === 'statement')
            ? { title: '거 래 명 세 서', footer: '위와 같이 거래명세합니다.' }
            : { title: '견 적 서', footer: '위와 같이 청구(영수)합니다.' };
        const blob = await generateRecoveryQuotation(order, addonDB, opts);
        if (!blob) { showToast('문서 생성 실패', 'error'); return; }
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
    } catch (e) {
        console.error('[printOrderDoc]', e);
        showToast('문서 출력 실패: ' + (e && e.message || e), 'error');
    } finally {
        showLoading(false);
    }
};

// ───── 작업지시서 (옵션+이미지 포함) ─────
async function generateRecoveryOrderSheet(order, addonDB) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation:'p', unit:'mm', format:'a4' });
    await _rcLoadFont(doc);

    const items = order.items || [];
    // 2026-05-14: 고객 첨부 파일 fallback — item.thumb / originalUrl 이 비어있을 때
    //   order.files (시스템 파일 제외 — order_sheet/quotation/_error_log) 에서 같은 index 의
    //   고객 파일 url 을 작업지시서 디자인 미리보기에 넣어준다.
    //   사용자 보고: 통합주문관리 '주문 파일 관리' 에는 이미지가 있는데 작업지시서엔 '이미지 없음' 표시됨.
    const customerFiles = (order.files || []).filter(function (f) {
        return f && f.url && f.type !== 'order_sheet' && f.type !== 'quotation' && f.type !== '_error_log';
    });
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.product) continue;
        if (i > 0) doc.addPage();

        // 네이비 헤더
        doc.setFillColor(26,35,126); doc.rect(0,0,210,20,'F');
        doc.setTextColor(255,255,255); doc.setFontSize(22);
        doc.setFont(_FONT_NAME,'bold'); doc.text('작 업 지 시 서', 105, 14, {align:'center'});

        // 주문 정보
        const startY = 30, boxH = 50;
        doc.setTextColor(0); doc.setDrawColor(0); doc.setLineWidth(0.4); doc.rect(15,startY,180,boxH);
        doc.setFontSize(10);
        let cy = startY + 8;
        _dt(doc, `주 문 번 호 :  ${order.id||'-'}`, 20, cy, {weight:'bold'});
        _dt(doc, `접 수 일 자 :  ${new Date(order.created_at||Date.now()).toLocaleDateString()}`, 80, cy);
        doc.setDrawColor(200); doc.setLineWidth(0.1); doc.line(20,cy+3,130,cy+3); cy+=8;
        doc.setFontSize(11);
        _dt(doc, `주   문   자 :  ${order.manager_name||'-'}`, 20, cy); cy+=6;
        _dt(doc, `연   락   처 :  ${order.phone||'-'}`, 20, cy); cy+=6;
        _dt(doc, '배 송 주 소 :', 20, cy); doc.setFontSize(10); _dt(doc, order.address||'-', 45, cy, {maxWidth:90}); cy+=10;
        doc.setFontSize(11);
        _dt(doc, '요 청 사 항 :', 20, cy);
        // 추천인 태그 제거
        let reqNote = (order.request_note || '없음').replace(/\n?##REF:[^#]+##/g, '').trim() || '없음';
        _dt(doc, reqNote, 45, cy, {maxWidth:130, weight:'bold'}, '#1d4ed8');

        // 배송 희망일
        let dateStr = '미지정';
        if (order.delivery_target_date) {
            const parts = order.delivery_target_date.split('-');
            dateStr = parts.length===3 ? `${parts[1]}.${parts[2]}` : order.delivery_target_date;
        }
        doc.setFontSize(12);
        _dt(doc, '배송 희망일', 165, startY+12, {align:'center', weight:'bold'}, '#ff0000');
        doc.setFontSize(42);
        _dt(doc, dateStr, 165, startY+32, {align:'center', weight:'bold'}, '#ff0000');
        doc.setDrawColor(255,0,0); doc.setLineWidth(0.5); doc.roundedRect(135,startY+5,55,35,3,3);

        // 담당자 바
        const staffY = startY + boxH + 5;
        doc.setFillColor(255,247,237); doc.setDrawColor(249,115,22); doc.setLineWidth(0.3);
        doc.rect(15,staffY,180,14,'FD');
        doc.setFontSize(10);
        _dt(doc, '배송책임자 : 서용규 (010-8272-3017)   |   제작책임자 : 변지웅 (010-5512-5366)', 105, staffY+8.5, {align:'center',weight:'bold'}, '#c2410c');

        // 제품 사양
        const prodY = staffY + 20;
        doc.setFillColor(240,240,240); doc.setDrawColor(0); doc.setLineWidth(0.1);
        doc.rect(15,prodY,180,10,'FD');
        doc.setTextColor(0); doc.setFontSize(11);
        _dt(doc, '제 작 사 양', 20, prodY+7, {weight:'bold'});
        _dt(doc, `수량: ${item.qty||1}개`, 185, prodY+7, {align:'right',weight:'bold'}, '#ff0000');

        const infoY = prodY + 18;
        doc.setFontSize(16);
        let prodName = item.product.name || '-';
        if (item.wallCount && item.wallCount > 1) prodName += ` (${item.wallCount}벽)`;
        _dt(doc, prodName, 20, infoY, {weight:'bold'});
        doc.setFontSize(11);
        let optY = infoY + 8;

        const wMm = item.product.w_mm || item.product.width_mm || 0;
        const hMm = item.product.h_mm || item.product.height_mm || 0;
        if (wMm && hMm) {
            _dt(doc, `사이즈 : ${Math.round(wMm)} x ${Math.round(hMm)} mm`, 25, optY, {}, '#555555');
            optY += 6;
        }

        // ★ 소재 표시
        const _itemCode = item.product.code || '';
        const _itemCat = item.product.category || '';
        const _itemMat = _materialCache[_itemCode] || item.product?.material || _materialCache['_cat_' + _itemCat] || '';
        if (_itemMat) {
            const _matDisplay = MATERIAL_LABELS[_itemMat] || _itemMat.replace(/_/g, ' ');
            _dt(doc, `소  재 : ${_matDisplay}`, 25, optY, {weight:'bold'}, '#7c3aed');
            optY += 6;
        }

        // ★ 옵션 표시 (버그#45: 다운로드 작업지시서에 아크릴 색상·부자재·키링 옵션 누락 → 웹 작업지시서와 동일하게 보강)
        let _optLines = [];
        const _optSeenCodes = new Set();   // 2026-10-15(버그#60): selectedAddons+addons 중복 방지
        if (item.selectedAddons && Object.keys(item.selectedAddons).length > 0) {
            Object.values(item.selectedAddons).forEach(code => {
                const add = addonDB[code]; if (!add) return;
                if (code) _optSeenCodes.add(code);
                const qty = (item.addonQuantities && item.addonQuantities[code]) || 1;
                _optLines.push(`• ${add.name_kr || add.display_name || add.name || code} (x${qty})`);
            });
        }
        // 아크릴 색상 (예: BLACK (CA-340))
        if (item.acrylicColor && (item.acrylicColor.name || item.acrylicColor.code)) {
            const _ac = item.acrylicColor;
            _optLines.push(`• 아크릴 색상: ${_ac.name || ''}${_ac.code ? ' (' + _ac.code + ')' : ''}`.trim());
        }
        // 마감/부자재/고리 (cotton-print·키링 등) — it.addons 배열 [{type,code,name}]
        if (Array.isArray(item.addons)) {
            item.addons.forEach(a => {
                if (!a || !(a.name || a.code)) return;
                if (a.code && _optSeenCodes.has(a.code)) return;   // selectedAddons 와 중복이면 skip
                if (a.code) _optSeenCodes.add(a.code);
                _optLines.push(`• ${a.name || a.code}`);
            });
        }
        // 키링/코롯토 옵션 (모양·칼선 / 인쇄면 / 포장)
        if (item._presetType === 'keyring' || item._presetType === 'korotto') {
            const _kc = item._keyringCut;
            if (_kc && (_kc.label || _kc.label_jp)) _optLines.push(`• 모양/칼선: ${_kc.label || _kc.label_jp}`);
            if (item._keyringSide) _optLines.push(`• 인쇄면: ${item._keyringSide === 'double' ? '양면' : '단면'}`);
            const _KWRAP = { plain: '비조립 무포장', insert: '조립 및 개별포장', top: '라벨인쇄포장', bulk: '비조립 무포장', none: '비조립 무포장' };
            _optLines.push(`• 포장: ${_KWRAP[item._presetWrapType] || item._presetWrapType || '비조립 무포장'}`);
        }
        // 2026-11-14: 배송 방법 표시 (착불용차배송·용차완제품 등 — 제작/배송팀 안내). 주문 시 저장된 라벨 우선.
        try {
            var _WO_SHIP_LABEL = { regional_truck_collect:'지방 착불용차배송', regional_truck_finished:'지방 용차배송(완제품)', regional_install:'지방 설치배송', regional_parcel_50k:'지방택배', regional_truck:'지방 용차배송', metro_install_simple:'수도권 무료배송', metro_install:'수도권 무료배송·무료설치', bundle_shipping:'다른 제품과 묶음배송' };
            var _woShip = item.shipping || null;
            var _woShipLbl = _woShip ? (_woShip.label || _WO_SHIP_LABEL[_woShip.method] || '') : '';
            if (_woShipLbl) _optLines.push('• 배송: ' + _woShipLbl);
        } catch (e) {}
        if (_optLines.length === 0) _optLines.push('• 기본 사양');
        _optLines.forEach(function (ln) { _dt(doc, ln, 25, optY); optY += 6; });

        // ★ 디자인 미리보기 (썸네일/원본 이미지)
        const imgBoxY = optY + 5;
        const footerY = 255;
        const imgBoxH = footerY - imgBoxY - 5;
        doc.setDrawColor(0); doc.setLineWidth(0.2); doc.rect(15,imgBoxY,180,imgBoxH);
        doc.setFontSize(9); doc.setTextColor(136,136,136);
        doc.text('< 디자인 시안 확인 >', 105, imgBoxY-2, {align:'center'});

        // 이미지 로드 시도: item.thumb → item.originalUrl → item.uploadedFiles[0] →
        //   order.files[i] (고객이 주문 단계에서 업로드한 파일).
        // 2026-05-14: 마지막 fallback 으로 customerFiles[i] 추가 — 주문 파일 관리에는
        //   이미지가 있는데 작업지시서엔 '이미지 없음' 떴던 증상 보강.
        let imgData = null;
        if (item.thumb) {
            imgData = await _rcLoadImage(item.thumb);
        }
        if (!imgData && item.originalUrl) {
            imgData = await _rcLoadImage(item.originalUrl);
        }
        if (!imgData && item.uploadedFiles && item.uploadedFiles[0]) {
            const uf = item.uploadedFiles[0];
            if (uf.thumb)        imgData = await _rcLoadImage(uf.thumb);
            if (!imgData && uf.originalUrl) imgData = await _rcLoadImage(uf.originalUrl);
            if (!imgData && uf.url) imgData = await _rcLoadImage(uf.url);
        }
        if (!imgData && customerFiles[i] && customerFiles[i].url) {
            imgData = await _rcLoadImage(customerFiles[i].url);
        }

        if (imgData) {
            try {
                let fmt = 'PNG'; if (imgData.startsWith('data:image/jpeg')) fmt = 'JPEG';
                const imgProps = doc.getImageProperties(imgData);
                const innerW = 176, innerH = imgBoxH - 4;
                let w = innerW, h = (imgProps.height * w) / imgProps.width;
                if (h > innerH) { h = innerH; w = (imgProps.width * h) / imgProps.height; }
                doc.addImage(imgData, fmt, 105-(w/2), imgBoxY+(imgBoxH/2)-(h/2), w, h);
            } catch(e) {}
        } else {
            doc.setTextColor(180,180,180); doc.setFontSize(12);
            doc.text('이미지 없음 (파일 별도 확인)', 105, imgBoxY + imgBoxH/2, {align:'center'});
        }
    }

    if (items.length === 0) {
        _dt(doc, '주문 항목 없음', 105, 100, {align:'center'});
    }
    return doc.output('blob');
}

// ───── 미결제 견적-취소 처리 (Stripe 누락 목록에서 숨김) ─────
// 실제로 결제하지 않은 견적-만-받은 주문을 status='관리자차단' 으로 숨김 처리.
// (메인 주문 목록도 '관리자차단' 은 자동으로 필터링됨)
window.dismissUnpaidOrder = async (orderId, btn) => {
    if (!confirm(`주문 #${orderId} 은 실제 카드결제 없이 견적만 받고 취소된 건이 맞나요?\n\n확인 시 '관리자차단' 상태로 변경되어 목록에서 사라집니다. (Stripe 대시보드에서 결제 성공이 있다면 절대 누르지 마세요.)`)) return;
    if (btn) btn.disabled = true;
    try {
        const { data: cur } = await sb.from('orders').select('admin_note').eq('id', orderId).single();
        const stamp = new Date().toLocaleString('ko-KR');
        const newNote = (cur?.admin_note ? (cur.admin_note + '\n') : '') + '[숨김] 견적만 받고 미결제 — ' + stamp;
        const { error } = await sb.from('orders').update({
            status: '관리자차단',
            payment_status: '주문취소',
            admin_note: newNote
        }).eq('id', orderId);
        if (error) throw error;
        loadStripeStuckOrders();
    } catch (e) {
        alert('처리 실패: ' + (e.message || e));
        if (btn) btn.disabled = false;
    }
};

// ───── PRO 구독 / 가맹 (subscriptions 테이블 Stripe 정기결제) ─────
window.loadSubscriptions = async () => {
    const list = document.getElementById('subsList');
    if (!list) return;
    list.innerHTML = '<div style="padding:14px; color:#78350f;">불러오는 중...</div>';
    const stFilter = document.getElementById('subFilterStatus')?.value || '';
    const pFilter = document.getElementById('subFilterPlan')?.value || '';
    try {
        let q = sb.from('subscriptions')
            .select('id, user_id, plan_type, status, current_period_end, stripe_subscription_id, created_at, updated_at')
            .order('created_at', { ascending: false })
            .limit(500);
        if (stFilter) q = q.eq('status', stFilter);
        if (pFilter === '__pro__') q = q.in('plan_type', ['pro_monthly', 'pro_annual', 'monthly', 'annual', 'pro']);
        else if (pFilter === '__franchise__') q = q.in('plan_type', ['franchise_monthly', 'franchise_annual', 'franchise_lifetime']);
        else if (pFilter === 'lifetime') q = q.in('plan_type', ['lifetime', 'franchise_lifetime', 'pro_lifetime']);
        const { data: subs, error } = await q;
        if (error) throw error;
        if (!subs || !subs.length) {
            list.innerHTML = '<div style="padding:14px; color:#94a3b8;">조건에 맞는 구독이 없습니다.</div>';
            return;
        }
        // 사용자 정보 join
        const userIds = [...new Set(subs.map(s => s.user_id).filter(Boolean))];
        const { data: profs } = await sb.from('profiles').select('id, username, email').in('id', userIds);
        const profMap = {}; (profs || []).forEach(p => profMap[p.id] = p);

        const stPill = (s) => {
            if (s === 'active') return '<span style="background:#dcfce7;color:#166534;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">✅ 활성</span>';
            if (s === 'past_due') return '<span style="background:#fef3c7;color:#92400e;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">⚠️ 결제실패</span>';
            if (s === 'canceled') return '<span style="background:#fee2e2;color:#b91c1c;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">❌ 취소</span>';
            if (s === 'trialing') return '<span style="background:#dbeafe;color:#1e40af;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">🆓 체험중</span>';
            return '<span style="background:#f1f5f9;color:#475569;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">' + _srEsc(s || '-') + '</span>';
        };
        const planLabel = (p) => {
            if (!p) return '-';
            if (/lifetime/i.test(p)) return '♾️ ' + p;
            if (/franchise/i.test(p)) return '🏬 ' + p;
            return '⭐ ' + p;
        };

        const totalActive = subs.filter(s => s.status === 'active').length;
        const summary = `<div style="padding:8px 10px; font-size:12px; color:#78350f; background:#fef9c3; border-bottom:1px solid #fde68a;">조회 ${subs.length}건 · 활성 <b>${totalActive}</b>건</div>`;
        const rows = subs.map(s => {
            const u = profMap[s.user_id] || {};
            const name = u.username || u.email || '(미상)';
            const email = u.email || '-';
            const created = s.created_at ? new Date(s.created_at).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' }) : '-';
            const expire = s.current_period_end ? new Date(s.current_period_end).toLocaleDateString('ko-KR') : '-';
            const stripeLink = s.stripe_subscription_id
                ? `<a href="https://dashboard.stripe.com/subscriptions/${_srEsc(s.stripe_subscription_id)}" target="_blank" style="color:#7c3aed; text-decoration:underline; font-family:monospace; font-size:11px;">${_srEsc(s.stripe_subscription_id.slice(0, 14))}…</a>`
                : '<span style="color:#cbd5e1;">-</span>';
            return `<tr style="border-bottom:1px solid #fef3c7;">
                <td style="padding:7px;">${_srEsc(created)}</td>
                <td style="padding:7px;">${_srEsc(name)}</td>
                <td style="padding:7px; font-family:monospace; font-size:11px;">${_srEsc(email)}</td>
                <td style="padding:7px; font-weight:700;">${planLabel(s.plan_type)}</td>
                <td style="padding:7px;">${stPill(s.status)}</td>
                <td style="padding:7px;">${_srEsc(expire)}</td>
                <td style="padding:7px;">${stripeLink}</td>
            </tr>`;
        }).join('');
        list.innerHTML = summary + `<table style="width:100%; font-size:12px; background:#fff; border-collapse:collapse;">
            <thead><tr style="background:#fef3c7;">
                <th style="padding:7px; text-align:left;">가입일시</th>
                <th style="padding:7px; text-align:left;">이름</th>
                <th style="padding:7px; text-align:left;">이메일</th>
                <th style="padding:7px; text-align:left;">플랜</th>
                <th style="padding:7px; text-align:left;">상태</th>
                <th style="padding:7px; text-align:left;">갱신일</th>
                <th style="padding:7px; text-align:left;">Stripe</th>
            </tr></thead><tbody>${rows}</tbody></table>`;
    } catch (e) {
        list.innerHTML = `<div style="padding:14px; color:#dc2626;">오류: ${_srEsc(e.message || e)}</div>`;
    }
};

// ───── 국가별 빠른 검색 버튼 ─────
window.setCountryQuick = function(value, btn){
    var sel = document.getElementById('filterSite');
    if (sel) {
        // 2026-06-09: 버튼 값 (__jp__/__us__/__overseas_pay__) 이 dropdown 옵션과 다름 →
        //   <select>.value 에 없는 값 설정 시 HTML 이 빈 문자열로 무효화 → 필터 0건 버그.
        //   dropdown 의 유효 옵션으로 매핑.
        var _btnToDropdown = {
            '__jp__': 'JP',
            '__us__': 'US',
            '__overseas_pay__': '__overseas__'
        };
        sel.value = _btnToDropdown[value] || value;
    }
    document.querySelectorAll('#countryQuickBar .cq-btn').forEach(function(b){
        b.classList.toggle('cq-active', b === btn);
    });
    if (typeof window.resetPage === 'function') window.resetPage();
    if (typeof window.loadOrders === 'function') window.loadOrders();
};

// ───── Stripe 결제완료 미반영 주문 복구 ─────
// JP/US/가맹점 해외PG 주문이 cotton-print.com 으로 리다이렉트되어 success.html 을
// 거치지 않은 결과 '임시작성' 으로 남은 건들을 관리자가 수동 확인 후 복구.
function _srEsc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }

window.loadStripeStuckOrders = async () => {
    const list = document.getElementById('stripeRecoveryList');
    if (!list) return;
    list.innerHTML = '<div style="padding:14px; color:#78350f;">불러오는 중...</div>';
    const days = Math.max(1, Math.min(365, parseInt(document.getElementById('stripeRecoverDays').value, 10) || 60));
    const siteSel = document.getElementById('stripeRecoverSite').value || '';
    const cutoffIso = new Date(Date.now() - days * 86400000).toISOString();
    const maxIso = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    try {
        let q = sb.from('orders')
            .select('id, created_at, site_code, manager_name, phone, total_amount, payment_method, items, franchise_slug, admin_note')
            .eq('status', '임시작성')
            .gte('created_at', cutoffIso)
            .lte('created_at', maxIso)
            .order('created_at', { ascending: false })
            .limit(300);
        if (siteSel === '__fr__') q = q.not('franchise_slug', 'is', null);
        else if (siteSel === '__jp_text__') q = q.eq('site_code', 'JP');
        else if (siteSel === '__en_text__') q = q.eq('site_code', 'US');
        else if (siteSel === '__overseas__' || siteSel === '__overseas_text__') {
            q = q.or('payment_method.ilike.*Stripe*,site_code.in.(JP,US,CN,SA,ES,DE,FR)');
        }
        else if (siteSel) q = q.eq('site_code', siteSel);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || !data.length) {
            list.innerHTML = '<div style="padding:14px; color:#16a34a; font-weight:700;">✅ 조건에 맞는 누락 주문이 없습니다.</div>';
            return;
        }
        const rows = data.map(o => {
            const dt = new Date(o.created_at).toLocaleString('ko-KR', { dateStyle:'short', timeStyle:'short' });
            const site = o.site_code || '-';
            const siteColor = site === 'JP' ? '#dc2626' : site === 'US' ? '#eab308' : site === 'KR' ? '#1e40af' : '#475569';
            const fr = o.franchise_slug ? `<span style="background:#ede9fe; color:#5b21b6; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:800;">🏬 ${_srEsc(o.franchise_slug)}</span>` : '';
            return `<tr style="border-bottom:1px solid #fef3c7;">
                <td style="padding:7px;">${dt}</td>
                <td style="padding:7px; font-family:monospace; font-weight:700;">#${o.id}</td>
                <td style="padding:7px;"><span style="color:${siteColor}; font-weight:800;">${site}</span></td>
                <td style="padding:7px;">${_srEsc(o.manager_name || '-')}</td>
                <td style="padding:7px; font-family:monospace;">${_srEsc(o.phone || '-')}</td>
                <td style="padding:7px; text-align:right; font-weight:800;">${(Number(o.total_amount) || 0).toLocaleString()}원</td>
                <td style="padding:7px;">${fr}</td>
                <td style="padding:7px; text-align:center; white-space:nowrap;">
                    <button class="btn btn-sm" style="background:#16a34a; color:#fff; padding:5px 10px; font-weight:700; font-size:11px; margin-right:4px;" onclick="recoverStripeOrder(${o.id}, this)" title="Stripe 결제 성공 확인 후 결제완료로 처리">✅ 결제완료로 처리</button>
                    <button class="btn btn-sm" style="background:#fff; color:#dc2626; padding:5px 8px; font-weight:700; font-size:11px; border:1px solid #fca5a5;" onclick="dismissUnpaidOrder(${o.id}, this)" title="실제 결제 안 한 견적만 받은 건 — 목록에서 숨김 처리">🚫 미결제(취소)</button>
                </td>
            </tr>`;
        }).join('');
        list.innerHTML = `<div style="padding:6px 8px; font-size:11px; color:#78350f; background:#fef9c3; border-bottom:1px solid #fde68a;">총 <b>${data.length}</b>건 발견. <b>Stripe 대시보드에서 결제 성공 여부를 확인한 뒤</b> 처리하세요.</div>
        <table style="width:100%; font-size:12px; background:#fff; border-collapse:collapse;">
            <thead><tr style="background:#fef3c7;">
                <th style="padding:7px; text-align:left;">일시</th>
                <th style="padding:7px; text-align:left;">주문번호</th>
                <th style="padding:7px; text-align:left;">사이트</th>
                <th style="padding:7px; text-align:left;">고객</th>
                <th style="padding:7px; text-align:left;">연락처</th>
                <th style="padding:7px; text-align:right;">금액</th>
                <th style="padding:7px; text-align:left;">가맹점</th>
                <th style="padding:7px; text-align:center;">처리</th>
            </tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
    } catch (e) {
        list.innerHTML = `<div style="padding:14px; color:#dc2626;">오류: ${_srEsc(e.message || e)}</div>`;
    }
};

window.recoverStripeOrder = async (orderId, btn) => {
    if (!confirm(`주문 #${orderId} 을(를) Stripe 결제완료로 처리할까요?\n\n반드시 Stripe 대시보드(dashboard.stripe.com/payments)에서 해당 주문번호의 결제가 성공했는지 먼저 확인하세요. 실결제가 없는데 처리하면 미결제 주문이 진행됩니다.`)) return;
    if (btn) btn.disabled = true;
    try {
        const { data: cur } = await sb.from('orders').select('admin_note, manager_name, address, site_code').eq('id', orderId).single();
        const stamp = new Date().toLocaleString('ko-KR');
        let auditNote = '[복구] Stripe 결제완료 수동 처리 — ' + stamp;
        // 이름/주소 기반 site_code 자동 교정 (옛 simple_order.js 버그로 KR로 잘못 저장된 해외 주문 보정)
        const name = cur?.manager_name || '';
        const haystack = name + ' ' + (cur?.address || '');
        const looksJp = /[ぁ-ヿ一-龯]/.test(haystack);
        const looksEn = !/[가-힣ぁ-ヿ一-龯]/.test(name) && /^[A-Za-z]/.test(name.trim());
        const updates = {
            status: '접수됨',
            payment_status: '결제완료',
            payment_method: 'Stripe Card (수동복구)'
        };
        if (looksJp && cur?.site_code !== 'JP') {
            updates.site_code = 'JP';
            auditNote += ' / site_code KR→JP 자동 교정';
        } else if (looksEn && cur?.site_code !== 'US') {
            updates.site_code = 'US';
            auditNote += ' / site_code KR→US 자동 교정';
        }
        updates.admin_note = (cur?.admin_note ? (cur.admin_note + '\n') : '') + auditNote;
        const { error } = await sb.from('orders').update(updates).eq('id', orderId);
        if (error) throw error;
        showToast && showToast(`#${orderId} 복구 완료${looksJp ? ' (JP)' : ''}`, 'success');
        loadStripeStuckOrders();
        if (window.loadOrders) window.loadOrders();
    } catch (e) {
        alert('복구 실패: ' + (e.message || e));
        if (btn) btn.disabled = false;
    }
};

// ───── 복구 실행 (기존 복구 문서 삭제 후 재생성) ─────
window.recoverMissingDocs = async () => {
    const logEl = document.getElementById('recoveryLog');
    if (logEl) logEl.innerHTML = '';
    const log = (msg) => { console.log(msg); if (logEl) logEl.innerHTML += msg + '<br>'; };

    log('🔍 주문 조회 중...');

    const { data: orders, error } = await sb.from('orders')
        .select('id, manager_name, phone, address, request_note, delivery_target_date, created_at, items, files, total_amount, discount_amount, site_code')
        .order('created_at', { ascending: false })
        .limit(200);

    if (error) { log('❌ 조회 실패: ' + error.message); return; }

    // 모든 주문에서 견적서/작업지시서 누락 또는 복구본(recovery) 찾기
    const targets = orders.filter(o => {
        const files = (o.files || []).filter(f => f.type !== '_error_log');
        const hasRealOrderSheet = files.some(f => f.type === 'order_sheet' && f.url && !f.url.includes('recovery'));
        const hasRealQuotation = files.some(f => f.type === 'quotation' && f.url && !f.url.includes('recovery'));
        const hasRecovery = files.some(f => f.url && f.url.includes('recovery'));
        return !hasRealOrderSheet || !hasRealQuotation || hasRecovery;
    });

    if (targets.length === 0) { log('✅ 모든 주문에 정상 문서가 존재합니다.'); return; }
    log(`📋 ${targets.length}건 대상 (누락 또는 이전 복구본 교체)`);

    targets.forEach(o => {
        const files = (o.files||[]).filter(f => f.type !== '_error_log');
        const types = files.map(f => f.type + (f.url?.includes('recovery')?' (복구)':'')).join(', ');
        log(`  📌 ${o.id} [${o.manager_name||'-'}] : ${types||'없음'}`);
    });

    if (!confirm(`${targets.length}건의 견적서/작업지시서를 (재)생성하시겠습니까?\n기존 복구본은 삭제 후 새로 만듭니다.`)) {
        log('⏹ 취소됨'); return;
    }

    await loadJsPDF();
    log('📦 jsPDF 로드 완료');

    const addonDB = await _rcLoadAddons();
    log(`📦 옵션 DB 로드 완료 (${Object.keys(addonDB).length}개)`);
    if (Object.keys(_materialCache).length === 0) await _loadMaterialCache();

    let success = 0, fail = 0;
    for (const order of targets) {
        try {
            // 기존 복구본 제거, 정상 파일만 유지
            const cleanFiles = (order.files||[]).filter(f =>
                f.type !== '_error_log' &&
                f.type !== 'order_sheet' &&
                f.type !== 'quotation'
            );
            // 정상본(recovery가 아닌)은 유지
            const origOS = (order.files||[]).find(f => f.type === 'order_sheet' && f.url && !f.url.includes('recovery'));
            const origQ = (order.files||[]).find(f => f.type === 'quotation' && f.url && !f.url.includes('recovery'));

            const updatedFiles = [...cleanFiles];
            if (origOS) updatedFiles.push(origOS);
            if (origQ) updatedFiles.push(origQ);

            // 견적서 재생성
            if (!origQ) {
                const blob = await generateRecoveryQuotation(order, addonDB);
                if (blob) {
                    const ts = Date.now();
                    const path = `orders/${order.id}/quotation_recovery_${ts}.pdf`;
                    const { error: upErr } = await sb.storage.from('orders').upload(path, blob, { upsert: true });
                    if (!upErr) {
                        const { data: urlData } = sb.storage.from('orders').getPublicUrl(path);
                        updatedFiles.push({ name: '견적서.pdf', url: urlData.publicUrl, type: 'quotation' });
                        log(`  ✅ ${order.id} 견적서`);
                    } else { log(`  ⚠️ ${order.id} 견적서 업로드 실패`); }
                }
            }

            // 작업지시서 재생성
            if (!origOS) {
                const blob = await generateRecoveryOrderSheet(order, addonDB);
                if (blob) {
                    const ts = Date.now();
                    const path = `orders/${order.id}/order_sheet_recovery_${ts}.pdf`;
                    const { error: upErr } = await sb.storage.from('orders').upload(path, blob, { upsert: true });
                    if (!upErr) {
                        const { data: urlData } = sb.storage.from('orders').getPublicUrl(path);
                        updatedFiles.push({ name: '작업지시서.pdf', url: urlData.publicUrl, type: 'order_sheet' });
                        log(`  ✅ ${order.id} 작업지시서`);
                    } else { log(`  ⚠️ ${order.id} 작업지시서 업로드 실패`); }
                }
            }

            await sb.from('orders').update({ files: updatedFiles }).eq('id', order.id);
            success++;
        } catch (e) {
            log(`  ❌ ${order.id} 오류: ${e.message}`);
            fail++;
        }
    }

    log(`\n🎉 완료! 성공: ${success}건, 실패: ${fail}건`);
    log('새로고침하면 반영됩니다.');
};

// ================================================================
// 2026-05-14: 데이터작업완료 토글 — 디자인 파일 준비 끝 → 다크팩토리로 신호 전달
// 사용자 요청: "데이터작업완료 버튼이 눌러지면 그 데이터가 다크팩토리로 넘어오면 좋겠어"
window.toggleDesignComplete = async function (orderId, btnEl) {
    if (!orderId) return;
    if (!confirm('이 주문의 디자인 작업이 모두 완료되었습니까?\n\n완료 표시 후:\n• 다크팩토리 (Google Drive) 폴더에 최종 파일이 동기화됩니다\n• 칼선 작업(자동/수동) 진행 가능\n\n* 디자인이 아직 미완성이면 취소를 누르세요.')) return;
    var origLabel = btnEl ? btnEl.innerHTML : '';
    try {
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> 처리중'; }
        var managerEmail = '';
        try { var { data: sess } = await sb.auth.getUser(); managerEmail = sess?.user?.email || ''; } catch (e) {}
        var { error } = await sb.from('orders').update({
            design_complete: true,
            design_complete_at: new Date().toISOString(),
            design_complete_by: managerEmail || 'admin'
        }).eq('id', orderId);
        if (error) { console.error('[toggleDesignComplete] update failed:', error); alert('실패: ' + (error.message || error)); return; }
        // 다크팩토리 (Drive) 동기화 재실행 — 최종 파일로 갱신
        try {
            sb.functions.invoke('sync-order-to-drive', { body: { order_id: orderId, design_finalized: true } })
                .then(function (r) {
                    if (r && r.error) console.warn('[drive sync] failed:', r.error.message || r.error);
                    else console.log('[drive sync] design finalized for', orderId, r?.data);
                })
                .catch(function (e) { console.warn('[drive sync] failed:', e?.message || e); });
        } catch (e) { console.warn('[drive sync] try failed:', e); }
        showToast && showToast('✅ 디자인 완료 → 다크팩토리 동기화 시작', 'success');
        if (typeof window.loadOrders === 'function') { try { window.loadOrders(); } catch (e) {} }
    } catch (e) {
        console.error('[toggleDesignComplete]', e);
        alert('오류: ' + (e.message || e));
        if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = origLabel; }
    }
};

// ================================================================
// 2026-05-14: 작업지시서 즉시 재생성 — DB 에서 최신 데이터로 PDF 생성하여 새 탭에서 열기
// 사용자 요청: "오늘 주문부터 작업지시서가 백지로 들어옴. 작업지시서는 패브릭처럼 주문번호 아래에 따로"
// 주문 시점에 생성된 order_sheet.pdf 가 비어있어도 (혹은 누락돼도) 이 함수로 즉시 만들어 볼 수 있음.
window.openWorkOrderFresh = async function (orderId, btnEl) {
    if (!orderId) return;
    var origLabel = btnEl ? btnEl.innerHTML : '';
    try {
        if (btnEl) {
            btnEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> 생성중';
            btnEl.disabled = true;
        }
        console.log('[openWorkOrderFresh] 시작 — orderId:', orderId);

        // 1) jsPDF + addon DB + material cache 로드 (이미 로드됐으면 캐시 히트)
        await loadJsPDF();
        const addonDB = await _rcLoadAddons();
        if (Object.keys(_materialCache).length === 0) await _loadMaterialCache();
        console.log('[openWorkOrderFresh] 라이브러리/캐시 로드 완료');

        // 2) 주문 조회
        const { data: order, error } = await sb
            .from('orders')
            .select('*')
            .eq('id', orderId)
            .single();
        if (error || !order) {
            alert('주문을 찾을 수 없습니다: ' + (error?.message || orderId));
            return;
        }
        console.log('[openWorkOrderFresh] 주문 로드:', { id: order.id, items_len: order.items?.length, manager: order.manager_name });
        if (!order.items || order.items.length === 0) {
            alert('주문에 상품 항목이 없습니다. (작업지시서 생성 불가)');
            return;
        }

        // 2.5) 각 item.product 정합성 진단 (백지 원인 추적)
        const missing = [];
        order.items.forEach((it, idx) => {
            if (!it.product) {
                missing.push({ idx, productName: it.productName, qty: it.qty, type: it.type });
            }
        });
        if (missing.length > 0) {
            console.warn('[openWorkOrderFresh] product 누락 항목:', missing);
            // product 누락 항목 자동 보정 — productName/qty 만으로 최소 product 구성
            order.items = order.items.map(it => {
                if (it.product) return it;
                return Object.assign({}, it, {
                    product: {
                        name: it.productName || it.product_name || '상품',
                        code: it.productCode || '-',
                        price: it.price || 0,
                        img: '',
                        w_mm: it.width || 0,
                        h_mm: it.height || 0
                    }
                });
            });
            console.log('[openWorkOrderFresh] product 보정 완료 —', missing.length, '건');
        }

        // 3) 작업지시서 PDF 생성 (저장 안 함 — 즉시 보기 전용)
        const blob = await generateRecoveryOrderSheet(order, addonDB);
        if (!blob) {
            alert('작업지시서 생성 실패. 콘솔 확인.');
            return;
        }
        console.log('[openWorkOrderFresh] PDF blob 생성 완료 — size:', blob.size);

        // 4) blob URL 로 새 탭 열기
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank');
        if (!win) {
            // 팝업 차단 시 다운로드 폴백
            const a = document.createElement('a');
            a.href = url;
            a.download = `작업지시서_${orderId}.pdf`;
            a.click();
        }
        // 30 초 후 URL 해제 (탭에서 로드 완료될 시간 충분)
        setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    } catch (e) {
        console.error('[openWorkOrderFresh] 실패:', e);
        alert('작업지시서 재생성 오류: ' + (e.message || e));
    } finally {
        if (btnEl) {
            btnEl.innerHTML = origLabel;
            btnEl.disabled = false;
        }
    }
};

// ================================================================

window.loadBankdaList = async () => {
    const startInput = document.getElementById('bankStartDate');
    const endInput = document.getElementById('bankEndDate');
    
    // 1. 날짜가 비어있으면 '이번 달 1일 ~ 오늘'로 자동 설정
    if (!startInput.value || !endInput.value) {
        const now = new Date();
        const krNow = new Date(now.getTime() + (9 * 60 * 60 * 1000));
        const todayStr = krNow.toISOString().split('T')[0];
        const year = krNow.getFullYear();
        const month = String(krNow.getMonth() + 1).padStart(2, '0');
        const firstDayStr = `${year}-${month}-01`;
        startInput.value = firstDayStr;
        endInput.value = todayStr;
    }

    const start = startInput.value;
    const end = endInput.value;
    const tbody = document.getElementById('bankListBody');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;"><div class="spinner"></div> 로딩 중...</td></tr>';

    try {
        // [수정] select('*') 로 변경하여 컬럼 오류 방지
        // 은행거래 + 미결제 주문을 병렬 조회
        const [txsRes, ordersRes] = await Promise.all([
            sb.from('bank_transactions')
                .select('*')
                .gte('transaction_date', start + 'T00:00:00')
                .lte('transaction_date', end + 'T23:59:59')
                .order('transaction_date', { ascending: false }),
            sb.from('orders')
                .select('id, manager_name, phone, total_amount, payment_status, created_at')
                .gte('created_at', start + 'T00:00:00')
                .neq('payment_status', '결제완료')
                .neq('payment_status', '입금확인')
        ]);

        const { data: txs, error } = txsRes;
        if (error) throw error;
        const { data: orders } = ordersRes;

        tbody.innerHTML = '';
        if (!txs || txs.length === 0) { 
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px;">기간 내 입금 내역이 없습니다.</td></tr>'; 
            return; 
        }

        let autoMatchList = [];

        txs.forEach(tx => {
            // [디버깅] 콘솔창(F12)을 확인해보세요. 실제 데이터에 이름이 어디 들어있는지 확인용입니다.
            console.log("Bank TX:", tx); 

            // [수정] 가능한 모든 이름 필드를 다 검사
            const displayName = tx.bk_jukyo || tx.input_name || tx.depositor || tx.sender || tx.content || tx.description || '이름미상';

            const matchOrder = orders ? orders.find(o => {
                const orderName = (o.manager_name || '').replace(/\s/g, ''); 
                const bankName = String(displayName).replace(/\s/g, '');
                return orderName === bankName && Math.abs((o.total_amount || 0) - tx.amount) < 100;
            }) : null;

            let statusBadge = '<span class="badge" style="background:#f1f5f9; color:#94a3b8;">미매칭</span>';
            let actionBtn = `<button class="btn btn-sm btn-outline" onclick="matchOrderManual('${tx.id}', '${displayName}')">수동 연결</button>`;

            if (tx.match_status === 'matched') {
                statusBadge = `<span class="badge" style="background:#e0e7ff; color:#3730a3;">연결됨</span>`;
                actionBtn = `<span style="font-size:11px; color:#aaa;">완료</span>`;
            } 
            else if (matchOrder) {
                statusBadge = `<span class="badge" style="background:#dcfce7; color:#166534; font-weight:bold;">✅ 매칭가능</span>`;
                actionBtn = `<button class="btn btn-success btn-sm" onclick="matchOrderManual('${tx.id}', '${displayName}', '${matchOrder.id}')">연결 (${matchOrder.manager_name})</button>`;
                autoMatchList.push({ txId: tx.id, orderId: matchOrder.id });
            }

            tbody.innerHTML += `
                <tr>
                    <td>${new Date(tx.transaction_date).toLocaleString()}</td>
                    <td style="font-weight:bold; color:#0f172a;">${displayName}</td>
                    <td style="text-align:right; font-weight:bold;">${tx.amount.toLocaleString()}원</td>
                    <td>${tx.bank_name || '-'}</td>
                    <td style="text-align:center;">${statusBadge}</td>
                    <td style="text-align:center;">${actionBtn}</td>
                </tr>`;
        });

        const existingBtn = document.getElementById('btnAutoMatch');
        if(existingBtn) existingBtn.remove();
        
        if(autoMatchList.length > 0) {
            const table = document.querySelector('#sec-bankda table');
            const btnHtml = `
                <div id="btnAutoMatch" style="margin-bottom:10px; padding:10px; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; display:flex; justify-content:space-between; align-items:center;">
                    <span style="color:#166534; font-weight:bold;">✨ ${autoMatchList.length}건 자동 매칭됨</span>
                    <button class="btn btn-success" onclick='executeAutoMatching(${JSON.stringify(autoMatchList)})'>🚀 일괄 연결하기</button>
                </div>`;
            table.insertAdjacentHTML('beforebegin', btnHtml);
        }

    } catch (e) {
        console.error(e);
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red;">오류: ${e.message}</td></tr>`;
    }
};
// [일괄 자동매칭 실행]
window.executeAutoMatching = async (list) => {
    if(!confirm(`${list.length}건을 일괄 연결하시겠습니까?`)) return;
    showLoading(true);
    try {
        const updates = list.map(item => {
            const p1 = sb.from('orders').update({ payment_status: '결제완료', payment_method: '무통장입금' }).eq('id', item.orderId);
            const p2 = sb.from('bank_transactions').update({ match_status: 'matched', matched_order_id: item.orderId }).eq('id', item.txId);
            return Promise.all([p1, p2]);
        });
        await Promise.all(updates);
        // 추천인 적립 + 2026-06-11: 디자인 마켓 의뢰 연동
        let _dmLinked = 0;
        for (const item of list) {
            await creditReferralBonus(item.orderId);
            const r = await _markDesignBidPaidIfLinked(item.orderId);
            if (r.matched) _dmLinked++;
        }
        const _msg = _dmLinked > 0 ? `완료되었습니다. (디자인 마켓 ${_dmLinked}건 동시 결제완료)` : "완료되었습니다.";
        showToast(_msg, "success");
        loadBankdaList();
    } catch(e) { showToast("오류: " + e.message, "error"); } finally { showLoading(false); }
};

window.runBankdaScraping = async () => {
    if(!confirm("최신 내역을 가져오시겠습니까?")) return;
    showLoading(true);
    try {
        const { data, error } = await sb.functions.invoke('bank-scraper', { method: 'POST' });
        if(error) throw error;
        showToast(`업데이트 완료: ${data.message || '성공'}`, "success");
        loadBankdaList();
    } catch(e) { showToast("실패: " + e.message, "error"); } finally { showLoading(false); }
};

window.matchOrderManual = async (txId, name, suggestedId = '') => {
    const orderId = prompt(`[${name}] 입금건과 연결할 주문번호를 입력하세요.`, suggestedId);
    if(!orderId) return;
    try {
        await sb.from('orders').update({ payment_status: '결제완료', payment_method: '무통장입금' }).eq('id', orderId);
        await sb.from('bank_transactions').update({ match_status: 'matched', matched_order_id: orderId }).eq('id', txId);
        await creditReferralBonus(orderId); // 추천인 적립
        // 2026-06-11: 디자인 마켓 의뢰 연동
        const r = await _markDesignBidPaidIfLinked(orderId);
        const _msg = r.matched ? "연결되었습니다. (디자인 마켓 결제완료 동시 처리)" : "연결되었습니다.";
        showToast(_msg, "success");
        loadBankdaList();
    } catch(e) { showToast("오류: " + e.message, "error"); }
};

// [배송 스케줄 및 기사 배정]
// ── 관리자 달력 뷰 ──
let adminCalDate = null;
const ADMIN_SLOTS = ["08:00","10:00","12:00","14:00","16:00","18:00","20:00"];
const ADMIN_MAX_TEAMS = 3;

window.loadDailyTasks = async () => {
    if (!adminCalDate) {
        const now = new Date();
        const krNow = new Date(now.getTime() + (9 * 60 * 60 * 1000));
        adminCalDate = new Date(krNow.getFullYear(), krNow.getMonth(), 1);
    }
    if (staffList.length === 0) {
        const { data } = await sb.from('admin_staff').select('id, name, role, color');
        staffList = data || [];
    }
    renderAdminCalendar();
};

window.adminCalChangeMonth = (delta) => {
    if (!adminCalDate) adminCalDate = new Date();
    adminCalDate.setMonth(adminCalDate.getMonth() + delta);
    renderAdminCalendar();
};

async function renderAdminCalendar() {
    const grid = document.getElementById('adminCalGrid');
    const titleEl = document.getElementById('adminCalTitle');
    if (!grid) return;

    const year = adminCalDate.getFullYear();
    const month = adminCalDate.getMonth();
    titleEl.textContent = `${year}년 ${month + 1}월`;

    // 월간 주문 데이터 조회
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month + 2 > 12 ? 1 : month + 2).padStart(2, '0')}-01`;
    const endYear = month + 2 > 12 ? year + 1 : year;

    showLoading(true);
    let orders = [];
    try {
        const { data, error } = await sb.from('orders')
            .select('id, delivery_target_date, installation_time, total_amount, manager_name, phone, status')
            .gte('delivery_target_date', startDate)
            .lt('delivery_target_date', `${endYear}-${String(month + 2 > 12 ? 1 : month + 2).padStart(2, '0')}-01`);
        if (!error && data) orders = data;
    } catch (e) { console.error(e); }
    showLoading(false);

    // 날짜별 주문 그룹
    const ordersByDate = {};
    orders.forEach(o => {
        if (!ordersByDate[o.delivery_target_date]) ordersByDate[o.delivery_target_date] = [];
        ordersByDate[o.delivery_target_date].push(o);
    });

    grid.innerHTML = '';

    // 요일 헤더
    ['일','월','화','수','목','금','토'].forEach(d => {
        grid.innerHTML += `<div style="background:#f1f5f9; padding:8px; text-align:center; font-weight:bold; font-size:13px; color:${d==='일'?'#ef4444':d==='토'?'#3b82f6':'#334155'};">${d}</div>`;
    });

    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;

    // 빈 칸
    for (let i = 0; i < firstDay; i++) {
        grid.innerHTML += `<div style="background:#fafafa; min-height:100px;"></div>`;
    }

    // 날짜 칸
    for (let d = 1; d <= lastDate; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayOrders = ordersByDate[dateStr] || [];
        const installOrders = dayOrders.filter(o => o.installation_time);
        const deliveryOnly = dayOrders.filter(o => !o.installation_time);
        const isToday = dateStr === todayStr;
        const dow = new Date(year, month, d).getDay();

        // 슬롯별 팀 수 계산
        const slotTeams = {};
        ADMIN_SLOTS.forEach(s => slotTeams[s] = 0);
        installOrders.forEach(o => {
            const startIdx = ADMIN_SLOTS.indexOf(o.installation_time);
            if (startIdx === -1) return;
            const total = o.total_amount || 0;
            const slots = total >= 5000000 ? 7 : (total >= 3000000 ? 2 : 1);
            const endIdx = slots === 7 ? ADMIN_SLOTS.length : Math.min(startIdx + slots, ADMIN_SLOTS.length);
            for (let i = (slots === 7 ? 0 : startIdx); i < endIdx; i++) slotTeams[ADMIN_SLOTS[i]]++;
        });
        const hasFullSlot = ADMIN_SLOTS.some(s => slotTeams[s] >= ADMIN_MAX_TEAMS);
        const allFull = ADMIN_SLOTS.every(s => slotTeams[s] >= ADMIN_MAX_TEAMS);

        let badges = '';
        if (installOrders.length > 0) badges += `<div style="font-size:10px; background:${allFull?'#fecaca':'#ede9fe'}; color:${allFull?'#dc2626':'#6d28d9'}; border-radius:4px; padding:1px 5px; margin-top:2px;">🔧 ${installOrders.length}건</div>`;
        if (deliveryOnly.length > 0) badges += `<div style="font-size:10px; background:#dbeafe; color:#2563eb; border-radius:4px; padding:1px 5px; margin-top:2px;">🚚 ${deliveryOnly.length}건</div>`;

        const cellBg = isToday ? '#fffbeb' : (allFull ? '#fef2f2' : '#fff');
        const borderStyle = isToday ? 'border:2px solid #f59e0b;' : '';

        grid.innerHTML += `<div onclick="openAdminSlotModal('${dateStr}')" style="background:${cellBg}; min-height:100px; padding:6px; cursor:pointer; position:relative; ${borderStyle} transition:0.15s;" onmouseenter="this.style.background='#f0f4ff'" onmouseleave="this.style.background='${cellBg}'">
            <div style="font-weight:bold; font-size:14px; color:${dow===0?'#ef4444':dow===6?'#3b82f6':'#334155'}; ${isToday?'background:#f59e0b; color:white; width:24px; height:24px; border-radius:50%; display:flex; align-items:center; justify-content:center;':''}">${d}</div>
            ${badges}
            ${hasFullSlot && !allFull ? '<div style="position:absolute; top:4px; right:4px; width:8px; height:8px; background:#f59e0b; border-radius:50;"></div>' : ''}
        </div>`;
    }
}

// ── 지역 판별 헬퍼 ──
function isMetroArea(address) {
    if (!address) return true;
    const metro = ['서울','경기','인천','성남','분당','수원','고양','용인','부천','안산','안양','화성','평택','시흥','파주','김포','광명','군포','하남','오산','이천','양주','구리','남양주','의정부','동두천','과천','양평','여주','가평','연천','포천','일산','판교','광교','동탄','위례','세종'];
    return metro.some(m => address.includes(m));
}
function isHoneycombOrder(order) {
    if (!order.items) return false;
    const items = Array.isArray(order.items) ? order.items : [];
    return items.some(item => {
        const cat = (item.category || item.product?.category || '').toLowerCase();
        const name = (item.productName || item.product?.name || '').toLowerCase();
        return cat.includes('honeycomb') || cat.includes('hc_') || name.includes('허니콤') || name.includes('honeycomb') || name.includes('ハニカムボード') || name.includes('ハニカム') || name.includes('リボード') || name.includes('re-board');
    });
}

// ── 모달 닫기 + 새로고침 + 5분 자동갱신 ──
let _adminSlotAutoTimer = null;
window.closeAdminSlotModal = () => {
    document.getElementById('adminSlotModal').style.display = 'none';
    if (_adminSlotAutoTimer) { clearInterval(_adminSlotAutoTimer); _adminSlotAutoTimer = null; }
};
window.adminSlotRefresh = () => {
    if (window._adminSlotDate) openAdminSlotModal(window._adminSlotDate);
};

// ── 관리자 날짜 클릭 팝업 ──
window.openAdminSlotModal = async (dateStr) => {
    const modal = document.getElementById('adminSlotModal');
    const titleEl = document.getElementById('adminSlotTitle');
    const content = document.getElementById('adminSlotContent');
    if (!modal) return;

    titleEl.textContent = `📅 ${dateStr} 설치/배송 스케줄`;
    modal.style.display = 'flex';
    content.innerHTML = '<div style="text-align:center; padding:20px;"><i class="fa-solid fa-spinner fa-spin"></i> 로딩중...</div>';
    // 5분 자동 갱신 타이머 (열릴 때마다 재시작)
    if (_adminSlotAutoTimer) clearInterval(_adminSlotAutoTimer);
    _adminSlotAutoTimer = setInterval(() => {
        if (document.getElementById('adminSlotModal').style.display !== 'none' && window._adminSlotDate) {
            const _stat = document.getElementById('adminSlotAutoStatus');
            if (_stat) { _stat.textContent = '⟳ 갱신중...'; _stat.style.color = '#0ea5e9'; }
            openAdminSlotModal(window._adminSlotDate);
        }
    }, 5 * 60 * 1000);

    const timeSelect = document.getElementById('adminSlotTime');
    if (timeSelect) timeSelect.innerHTML = ADMIN_SLOTS.map(s => `<option value="${s}">${s}</option>`).join('');
    window._adminSlotDate = dateStr;

    try {
        const { data: orders } = await sb.from('orders')
            .select('id, installation_time, delivery_period, assigned_team, is_province_install, install_duration_min, total_amount, manager_name, phone, address, status, staff_driver_id, items, delivery_target_date, admin_note')
            .eq('delivery_target_date', dateStr)
            .not('status', 'in', '("취소됨","취소","삭제됨","임시작성","결제대기")');
        const dayOrders = orders || [];

        // [Phase 2] 기간×팀 매트릭스: periodOrders[period][team] = [orders...]
        const PERIOD_KEYS = ['am', 'pm', 'night', 'any'];
        const TEAM_KEYS_ADMIN = ['seoul', 'hwaseong', 'north', 'unassigned'];
        const periodOrders = {};
        PERIOD_KEYS.forEach(p => {
            periodOrders[p] = { seoul: [], hwaseong: [], north: [], unassigned: [] };
        });

        // installation_time → period 매핑 폴백
        const _legacyToPeriod = (t) => {
            if (!t) return null;
            if (t < '12:00') return 'am';
            if (t < '18:00') return 'pm';
            return 'night';
        };

        const installOrders = dayOrders.filter(o => o.delivery_period || o.installation_time);
        installOrders.forEach(o => {
            const period = o.delivery_period || _legacyToPeriod(o.installation_time);
            if (!period || !periodOrders[period]) return;
            const team = (o.assigned_team && periodOrders[period][o.assigned_team]) ? o.assigned_team : 'unassigned';
            periodOrders[period][team].push(o);
        });

        // 철거 건: admin_note의 rdate=dateStr이면 해당 시간대에 표시 (파랑 배지)
        try {
            const { data: rData } = await sb.from('orders')
                .select('id, admin_note, manager_name, phone, address, total_amount, status, assigned_team')
                .ilike('admin_note', `%rdate=${dateStr}%`);
            // 중복 제거: 같은 주문 ID 또는 같은 고객(이름+전화)은 1회만
            const _seenIds = new Set();
            const _seenCustomers = new Set();
            (rData || []).forEach(o => {
                if (_seenIds.has(o.id)) return;
                const ck = `${(o.manager_name||'').trim()}|${(o.phone||'').replace(/\D/g,'')}`;
                if (ck !== '|' && _seenCustomers.has(ck)) return;
                _seenIds.add(o.id);
                if (ck !== '|') _seenCustomers.add(ck);

                const m = (o.admin_note || '').match(/rtime=(\d{2}:\d{2})/);
                const period = m ? _legacyToPeriod(m[1]) : 'any';
                if (!period || !periodOrders[period]) return;
                const team = (o.assigned_team && periodOrders[period][o.assigned_team]) ? o.assigned_team : 'unassigned';
                periodOrders[period][team].push({ ...o, _isRemoval: true });
            });
        } catch(e) { console.warn('철거 조회 실패:', e); }

        // 일반 배송 분류 (installation_time 없는 건만)
        const deliveryOnly = dayOrders.filter(o => !o.installation_time);
        // admin_note에서 SHIPPING meta 파싱
        const _parseShipFee = (o) => {
            const m = (o.admin_note || '').match(/\[SHIPPING:fee=(\d+)/);
            return m ? parseInt(m[1]) : 0;
        };
        const _isBoardCourier   = (fee) => fee === 30000;     // 보드류 택배
        const _isStdCourier     = (fee) => fee === 5000;      // 기타제품 일반택배
        const _isMetroPaidInst  = (fee) => fee === 100000;    // 수도권 유료설치
        const _isLocalTruck     = (fee) => fee === 200000;    // 지방 용차배송
        const _isLocalInstall   = (fee) => fee === 700000;    // 지방 설치배송
        const _isMetroRemoval   = (fee) => fee === 100001;    // 수도권 철거
        const _isAnyKnown = (fee) => _isBoardCourier(fee)||_isStdCourier(fee)||_isMetroPaidInst(fee)||_isLocalTruck(fee)||_isLocalInstall(fee)||_isMetroRemoval(fee);
        // 2026-08-16: 원지(허니콤보드 원판)는 items 로 판정 → 「보드류」로 확실히 분리 (배송비 의존 X)
        const _isRawBoardOrder = (o) => {
            try {
                const items = Array.isArray(o.items) ? o.items : [];
                return items.some(it => {
                    const p = (it && it.product) || {};
                    const cat = (p.category || '').toLowerCase();
                    const code = (p.code || '').toLowerCase();
                    const name = ((p.name||'') + ' ' + (p.name_kr||'')).toLowerCase();
                    return cat === 'wholesale board prices' || cat.indexOf('원판') >= 0 || cat.indexOf('raw') >= 0
                        || code.indexOf('hb_rb') === 0 || code.indexOf('hb_raw') === 0
                        || /원판|raw\s*board|raw\s*sheet/.test(name);
                });
            } catch(e) { return false; }
        };
        const dlvFreeMetro      = deliveryOnly.filter(o => { const f=_parseShipFee(o); return !_isRawBoardOrder(o) && !_isAnyKnown(f) && isMetroArea(o.address); });
        const dlvMetroPaidInst  = deliveryOnly.filter(o => _isMetroPaidInst(_parseShipFee(o)));
        // 지방 용차배송: 명시적 용차(200000) + 비수도권 주소의 기타(fee 미상) 주문 포함 (원지 제외)
        const dlvLocalTruck     = deliveryOnly.filter(o => {
            if (_isRawBoardOrder(o)) return false;
            const f = _parseShipFee(o);
            if (_isLocalTruck(f)) return true;
            if (!_isAnyKnown(f) && !isMetroArea(o.address)) return true;
            return false;
        });
        const dlvLocalInstall   = deliveryOnly.filter(o => _isLocalInstall(_parseShipFee(o)));
        // 보드류: 원지 주문(items) OR 보드류 택배비(30000)
        const dlvBoardCourier   = deliveryOnly.filter(o => _isRawBoardOrder(o) || _isBoardCourier(_parseShipFee(o)));
        const dlvStdCourier     = deliveryOnly.filter(o => _isStdCourier(_parseShipFee(o)));
        const dlvMetroRemoval   = deliveryOnly.filter(o => _isMetroRemoval(_parseShipFee(o)));
        const dlvOther          = []; // 기타 배송 → 지방 용차배송으로 통합

        // ── 단일 컬럼 레이아웃 — 6 섹션 (팀1/팀2/팀3/지방용차/지방설치/택배) ──
        let html = '<div style="max-width:900px; margin:0 auto;">';

        // ===== 좌측: 3 시간대 × 3팀 매트릭스 =====
        // 2026-08-16: 성수기 캐파 오전4/오후4/야간3/시간무관12 (order.js PERIOD_CAPACITY 와 동기화)
        const PERIOD_META = {
            am:    { label:'🌅 오전',  sub:'08:00–12:00', cap:4,  bg:'#fef3c7', fg:'#92400e' },
            pm:    { label:'☀️ 오후',  sub:'12:00–18:00', cap:4,  bg:'#fed7aa', fg:'#9a3412' },
            night: { label:'🌙 야간',  sub:'18:00–22:00', cap:3,  bg:'#e0e7ff', fg:'#3730a3' },
            any:   { label:'📅 시간 무관', sub:'기사가 경로 최적화', cap:12, bg:'#f3f4f6', fg:'#374151' }
        };
        const TEAM_META = {
            seoul:      { label:'🔵 1팀', shortLabel:'1팀', color:'#1d4ed8', bg:'#dbeafe' },
            hwaseong:   { label:'🟡 2팀', shortLabel:'2팀', color:'#92400e', bg:'#fef3c7' },
            north:      { label:'🟣 3팀', shortLabel:'3팀', color:'#4338ca', bg:'#e0e7ff' },
            unassigned: { label:'⚪ 미배정',        shortLabel:'미배정', color:'#64748b', bg:'#f1f5f9' }
        };
        const TEAM_ORDER = ['seoul', 'hwaseong', 'north'];
        const _slotPillBase = 'display:inline-flex;align-items:center;justify-content:center;height:20px;padding:0 8px;border-radius:999px;font-size:10px;font-weight:700;cursor:pointer;border:1.5px solid;';
        const _slotPillOff  = _slotPillBase + 'background:#fff;color:#64748b;border-color:#cbd5e1;';
        const _slotPillOn   = _slotPillBase + 'background:#f97316;color:#fff;border-color:#ea580c;box-shadow:0 1px 4px rgba(249,115,22,0.3);';

        html += '<div>';
        html += '<h4 style="margin:0 0 12px 0; font-size:17px; color:#6d28d9;"><i class="fa-solid fa-wrench"></i> 팀별 스케줄</h4>';

        // 팀별로 주문 통합 (기간 구분 없이 한 리스트로 - 순서 조정 가능)
        // 저장된 수동 순서 적용 (localStorage)
        const orderKey = `adminTeamOrder_${dateStr}`;
        let savedOrders = {};
        try { savedOrders = JSON.parse(localStorage.getItem(orderKey) || '{}'); } catch(e) {}

        // 기간 우선순위 (기본 정렬): 오전 → 오후 → 야간 → 무관
        const PERIOD_PRIORITY = { am:0, pm:1, night:2, any:3 };
        const _periodOfOrder = (o) => o.delivery_period || _legacyToPeriod(o.installation_time) || 'any';

        const teamFlat = { seoul: [], hwaseong: [], north: [], unassigned: [] };
        Object.keys(teamFlat).forEach(t => {
            PERIOD_KEYS.forEach(p => {
                (periodOrders[p][t] || []).forEach(o => teamFlat[t].push(o));
            });
            // 기본 정렬: 기간 순, 같은 기간이면 생성시간 순
            teamFlat[t].sort((a, b) => {
                const pa = PERIOD_PRIORITY[_periodOfOrder(a)] ?? 9;
                const pb = PERIOD_PRIORITY[_periodOfOrder(b)] ?? 9;
                if (pa !== pb) return pa - pb;
                return 0;
            });
            // 사용자가 수동으로 저장한 순서 적용
            const saved = savedOrders[t];
            if (saved && Array.isArray(saved) && saved.length) {
                const idx = (id) => { const i = saved.indexOf(String(id)); return i === -1 ? 9999 : i; };
                teamFlat[t].sort((a, b) => idx(a.id) - idx(b.id));
            }
        });

        // 상단 요약 바
        html += '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 14px; margin-bottom:14px; display:flex; gap:14px; flex-wrap:wrap; font-size:12px; font-weight:700;">';
        html += '<span style="color:#475569;">📊 팀별 총 건수:</span>';
        ['seoul','hwaseong','north','unassigned'].forEach(t => {
            const m = TEAM_META[t];
            const cnt = teamFlat[t].length;
            if (cnt === 0 && t !== 'seoul' && t !== 'hwaseong') return;
            const overLim = cnt > 8;
            html += `<span style="display:inline-flex; align-items:center; gap:5px; padding:2px 10px; border-radius:999px; background:${m.bg}; color:${m.color}; ${overLim?'outline:2px solid #dc2626;':''}">${m.shortLabel} <b style="font-size:13px;">${cnt}</b>${overLim?' ⚠️':''}</span>`;
        });
        const totalCount = Object.values(teamFlat).reduce((a,arr)=>a+arr.length,0);
        html += `<span style="margin-left:auto; color:#64748b;">합계 <b style="color:#0f172a; font-size:13px;">${totalCount}건</b></span>`;
        html += `<button onclick="window.rebalanceDeliveryTeams('${dateStr}').then(()=>window.openAdminSlotModal('${dateStr}'))" style="padding:4px 12px; background:#6366f1; color:#fff; border:none; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">🔄 재배정</button>`;
        html += '</div>';

        // 팀별 카드 (순차 리스트 + 위아래 버튼)
        TEAM_ORDER.forEach(teamKey => {
            const meta = TEAM_META[teamKey];
            const list = teamFlat[teamKey];
            const isResting = list.length === 0;
            // 팀 총 소요시간 (설치만, 철거 제외)
            const _teamHours = list.reduce((acc, o) => {
                if (o._isRemoval) return acc;
                return acc + Math.max(1, Math.ceil((o.total_amount||0) / 1000000));
            }, 0);

            html += `<div style="margin-bottom:14px; border:1.5px solid ${meta.color}; border-radius:12px; overflow:hidden; ${isResting?'opacity:0.5;':''}">
                <div style="padding:12px 16px; background:${meta.bg}; color:${meta.color}; font-weight:900; display:flex; align-items:center; gap:10px;">
                    <span style="font-size:16px;">${meta.label}</span>
                    ${_teamHours>0?`<span style="background:#fff; padding:2px 10px; border-radius:999px; font-size:12px; font-weight:800;">⏱ 총 ${_teamHours}시간</span>`:''}
                    <span style="margin-left:auto; background:#fff; padding:2px 10px; border-radius:999px; font-size:12px;">${list.length}건${isResting?' (쉼)':''}</span>
                </div>
                <div style="padding:8px; background:#fff;">`;

            if (list.length === 0) {
                html += '<div style="font-size:12px; color:#94a3b8; text-align:center; padding:14px; font-style:italic;">오늘은 쉬는 날 💤</div>';
            } else {
                list.forEach((o, idx) => {
                    const isBlock = (o.manager_name||'').startsWith('[차단]') || o.status === '관리자차단';
                    const _n = o.admin_note || '';
                    const _insp = /\[CHK:insp=1\]/.test(_n);
                    const _ld = /\[CHK:loaded=1\]/.test(_n);
                    const _dv = /\[CHK:delivered=1\]/.test(_n) || /\[CHK:installed=1\]/.test(_n) || /\[CHK:removed=1\]/.test(_n);
                    const _phM = _n.match(/\[PHOTOS:([^\]]+)\]/);
                    const _phUrls = _phM ? _phM[1].split(',').filter(Boolean) : [];
                    const periodKey2 = _periodOfOrder(o);
                    const periodMeta = PERIOD_META[periodKey2] || PERIOD_META.any;
                    const province = o.is_province_install ? ' <span style="background:#fee2e2;color:#991b1b;font-size:10px;font-weight:800;padding:1px 5px;border-radius:3px;">지방</span>' : '';
                    const rowBg = isBlock ? '#fef2f2' : (o._isRemoval ? '#eff6ff' : '#fafbfc');
                    const rowBorder = isBlock ? '#dc2626' : (o._isRemoval ? '#2563eb' : '#e2e8f0');

                    if (isBlock) {
                        html += `<div style="padding:8px 10px; border-left:3px solid ${rowBorder}; background:${rowBg}; margin-bottom:5px; border-radius:4px; font-size:12px; color:#991b1b;"><b>🚫 관리자 차단</b> <button style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:11px; padding:0 4px;" onclick="adminRemoveInstallation('${o.id}','${dateStr}')">[해제]</button></div>`;
                        return;
                    }

                    const kindLabel = o._isRemoval ? '🔧 철거' : '🔧 설치';
                    const isFirst = idx === 0;
                    const isLast = idx === list.length - 1;
                    // 💰 금액 + ⏱️ 소요예상 (100만원당 1시간, 이동포함, 최소 1시간)
                    const _totalKRW = o.total_amount || 0;
                    const _amtLabel = _totalKRW >= 10000 ? (Math.round(_totalKRW/10000).toLocaleString()+'만원') : (_totalKRW.toLocaleString()+'원');
                    const _hoursEst = Math.max(1, Math.ceil(_totalKRW / 1000000));
                    const _durLabel = o._isRemoval ? '' : `⏱ ${_hoursEst}시간`;
                    html += `<div style="padding:10px 12px; border-left:3px solid ${rowBorder}; background:${rowBg}; margin-bottom:5px; border-radius:6px; font-size:13px; display:flex; gap:10px; align-items:flex-start;">
                        <div style="display:flex; flex-direction:column; gap:2px; flex-shrink:0;">
                            <button onclick="window.adminMoveTeamOrder('${dateStr}','${teamKey}','${o.id}',-1)" style="padding:2px 6px; background:${isFirst?'#f1f5f9':'#fff'}; border:1px solid #cbd5e1; border-radius:4px; cursor:${isFirst?'not-allowed':'pointer'}; font-size:10px; color:${isFirst?'#cbd5e1':'#475569'};" ${isFirst?'disabled':''}>▲</button>
                            <div style="text-align:center; font-size:11px; font-weight:900; color:${meta.color};">${idx+1}</div>
                            <button onclick="window.adminMoveTeamOrder('${dateStr}','${teamKey}','${o.id}',1)" style="padding:2px 6px; background:${isLast?'#f1f5f9':'#fff'}; border:1px solid #cbd5e1; border-radius:4px; cursor:${isLast?'not-allowed':'pointer'}; font-size:10px; color:${isLast?'#cbd5e1':'#475569'};" ${isLast?'disabled':''}>▼</button>
                        </div>
                        <div style="flex:1; min-width:0;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:4px;">
                                <div>
                                    <b style="color:#0f172a; font-size:14px;">${o.manager_name||'고객'}</b>
                                    ${o.phone ? `<span style="color:#6366f1; font-size:12px; margin-left:6px;">📞 ${o.phone}</span>` : ''}
                                </div>
                                <div style="display:flex; gap:4px; flex-shrink:0; flex-wrap:wrap; justify-content:flex-end;">
                                    <span style="background:#fef9c3; color:#854d0e; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px;">💰 ${_amtLabel}</span>
                                    ${_durLabel?`<span style="background:#ddd6fe; color:#5b21b6; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px;">${_durLabel}</span>`:''}
                                    <span style="background:${periodMeta.bg}; color:${periodMeta.fg}; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px;">${periodMeta.label}</span>
                                    <span style="color:${o._isRemoval?'#2563eb':'#6d28d9'}; font-size:11px; font-weight:800;">${kindLabel}</span>
                                </div>
                            </div>
                            ${o.address ? `<div style="color:#64748b; font-size:12px; margin-bottom:4px;">📍 ${o.address}${province}</div>` : ''}
                            <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
                                <span onclick="event.stopPropagation();adminToggleOrderCheck('${o.id}','insp',${!_insp})" style="${_insp?_slotPillOn:_slotPillOff}">검수완료</span>
                                <span onclick="event.stopPropagation();adminToggleOrderCheck('${o.id}','loaded',${!_ld})" style="${_ld?_slotPillOn:_slotPillOff}">적재완료</span>
                                <span onclick="event.stopPropagation();adminToggleOrderCheck('${o.id}','delivered',${!_dv})" style="${_dv?_slotPillOn:_slotPillOff}">${o._isRemoval?'철거':'설치'}완료</span>
                                ${_phUrls.length ? `<span onclick="event.stopPropagation();adminViewPhotos('${o.id}', ${JSON.stringify(_phUrls).replace(/"/g,'&quot;')})" style="${_slotPillBase}background:#0ea5e9;color:#fff;border-color:#0284c7;">📸${_phUrls.length}</span>` : ''}
                                <span style="margin-left:auto; display:flex; gap:3px;">
                                    ${TEAM_ORDER.filter(t=>t!==teamKey).map(t=>`<button onclick="window.adminTransferTeam('${dateStr}','${o.id}','${t}')" style="padding:2px 8px; font-size:10px; background:#fff; border:1.5px solid ${TEAM_META[t].color}; color:${TEAM_META[t].color}; border-radius:999px; cursor:pointer; font-weight:700;" title="${TEAM_META[t].shortLabel}(으)로 이동">→${TEAM_META[t].shortLabel}</button>`).join('')}
                                </span>
                            </div>
                        </div>
                    </div>`;
                });
            }
            html += '</div></div>';
        });

        // 미배정 섹션 (있을 때만)
        const unassignedCount = teamFlat.unassigned.length;
        if (unassignedCount > 0) {
            html += `<div style="margin-bottom:14px; padding:12px 14px; background:#fef3c7; border:1.5px dashed #f59e0b; border-radius:10px;">
                <div style="font-size:13px; font-weight:800; color:#92400e; margin-bottom:8px;">⚠️ 미배정 주문 ${unassignedCount}건 — 팀 배정 필요</div>
                <button onclick="window.rebalanceDeliveryTeams('${dateStr}').then(()=>window.openAdminSlotModal('${dateStr}'))" style="padding:6px 16px; background:#f59e0b; color:#fff; border:none; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;">🤖 자동 배정 실행</button>
            </div>`;
        }

        html += '</div>';

        // ===== 지방/택배 섹션 (팀 섹션 아래 순차 렌더링) =====
        html += '<div style="margin-top:22px; padding-top:14px; border-top:2px dashed #cbd5e1;"></div>';

        // 🚐 지방 용차배송
        html += `<div style="margin-bottom:14px; border:1.5px solid #ec4899; border-radius:12px; overflow:hidden;">
            <div style="padding:12px 16px; background:#fdf2f8; color:#be185d; font-weight:900; display:flex; align-items:center; gap:10px;">
                <span style="font-size:16px;">🚐 지방 용차배송</span>
                <span style="margin-left:auto; background:#fff; padding:2px 10px; border-radius:999px; font-size:12px;">${dlvLocalTruck.length}건</span>
            </div>
            <div style="padding:8px; background:#fff;">`;
        if (dlvLocalTruck.length === 0) {
            html += '<div style="font-size:12px; color:#94a3b8; text-align:center; padding:14px; font-style:italic;">해당 없음</div>';
        } else {
            html += renderDeliveryGroup('', dlvLocalTruck, '#ec4899', '#fff', false, 'local_truck');
        }
        html += '</div></div>';

        // 🏗️ 지방 설치배송은 각 팀 섹션에 포함되어 있으므로 별도 섹션 제거

        // 📦 택배 (보드류 + 일반택배 + 기타)
        const courierAll = [...dlvBoardCourier, ...dlvStdCourier, ...dlvOther];
        html += `<div style="margin-bottom:14px; border:1.5px solid #f59e0b; border-radius:12px; overflow:hidden;">
            <div style="padding:12px 16px; background:#fffbeb; color:#b45309; font-weight:900; display:flex; align-items:center; gap:10px;">
                <span style="font-size:16px;">📦 택배</span>
                <span style="font-size:11px; color:#92400e; font-weight:600; opacity:0.85;">(보드류·일반택배)</span>
                <span style="margin-left:auto; background:#fff; padding:2px 10px; border-radius:999px; font-size:12px;">${courierAll.length}건</span>
            </div>
            <div style="padding:8px; background:#fff;">`;
        if (courierAll.length === 0) {
            html += '<div style="font-size:12px; color:#94a3b8; text-align:center; padding:14px; font-style:italic;">해당 없음</div>';
        } else {
            if (dlvBoardCourier.length > 0) html += renderDeliveryGroup('보드류 택배', dlvBoardCourier, '#f59e0b', '#fffbeb', false, 'courier');
            if (dlvStdCourier.length > 0)   html += renderDeliveryGroup('일반택배',     dlvStdCourier,   '#10b981', '#ecfdf5', false, 'courier');
            if (dlvOther.length > 0)        html += renderDeliveryGroup('기타 배송',    dlvOther,        '#64748b', '#f1f5f9', false, 'courier');
        }
        html += '</div></div>';

        html += '</div>'; // 단일 컬럼 닫기

        content.innerHTML = html;
    } catch (e) {
        content.innerHTML = `<div style="color:red; padding:20px;">오류: ${e.message}</div>`;
    }
};

function _dedupeByName(orders) {
    const seen = new Map();
    orders.forEach(o => {
        const key = (o.manager_name || '') + '|' + (o.phone || '');
        if (!seen.has(key)) seen.set(key, o);
    });
    return [...seen.values()];
}

function renderDeliveryGroup(title, orders, color, bg, showTime, mode) {
    orders = _dedupeByName(orders);
    // mode: 'local_truck' (검수/적재/배송출발) | 'courier' (포장/택배출발) | 기본 (full)
    let html = title ? `<div style="margin-bottom:14px;">
        <div style="font-size:15px; font-weight:bold; color:${color}; padding:8px 12px; background:${bg}; border-radius:6px 6px 0 0; border-left:3px solid ${color};">${title} (${orders.length}건)</div>
        <div style="border:1px solid #e2e8f0; border-top:none; border-radius:0 0 6px 6px;">` : '<div style="margin-bottom:4px;"><div>';
    orders.forEach(o => {
        const driver = staffList.find(s => s.id == o.staff_driver_id);
        const isDone = o.status === '배송완료' || o.status === '완료됨';
        const installInfo = showTime ? getInstallationDisplayInfo(o) : null;
        const note = o.admin_note || '';
        const loadedChk    = /\[CHK:loaded=1\]/.test(note);
        const deliveredChk = /\[CHK:delivered=1\]/.test(note) || /\[CHK:installed=1\]/.test(note) || /\[CHK:removed=1\]/.test(note);
        const courierChk   = /\[CHK:courier=1\]/.test(note);
        const inspChecked  = /\[CHK:insp=1\]/.test(note);
        const _photosM     = note.match(/\[PHOTOS:([^\]]+)\]/);
        const _photoUrls   = _photosM ? _photosM[1].split(',').filter(Boolean) : [];
        const pillBase = 'display:inline-flex;align-items:center;justify-content:center;min-width:54px;height:28px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.12s;user-select:none;border:1.5px solid;';
        const pillOff = pillBase + 'background:#fff;color:#64748b;border-color:#cbd5e1;';
        const pillOn  = pillBase + 'background:#f97316;color:#fff;border-color:#ea580c;box-shadow:0 2px 6px rgba(249,115,22,0.35);';
        // 모드별 버튼 정의
        let actionPills = '';
        if (mode === 'courier') {
            // 포장완료 / 택배출발
            actionPills = `
                <span onclick="adminToggleOrderCheck('${o.id}','loaded',${!loadedChk})" style="${loadedChk?pillOn:pillOff}">포장완료</span>
                <span onclick="adminToggleOrderCheck('${o.id}','courier',${!courierChk})" style="${courierChk?pillOn:pillOff}">택배출발</span>`;
        } else if (mode === 'local_truck') {
            // 검수완료 / 적재완료 / 배송출발
            actionPills = `
                <span onclick="adminToggleOrderCheck('${o.id}','insp',${!inspChecked})" style="${inspChecked?pillOn:pillOff}">검수완료</span>
                <span onclick="adminToggleOrderCheck('${o.id}','loaded',${!loadedChk})" style="${loadedChk?pillOn:pillOff}">적재완료</span>
                <span onclick="adminToggleOrderCheck('${o.id}','delivered',${!deliveredChk})" style="${deliveredChk?pillOn:pillOff}">배송출발</span>`;
        } else {
            // 기본 (full, legacy)
            actionPills = `
                <span onclick="adminToggleOrderCheck('${o.id}','insp',${!inspChecked})" style="${inspChecked?pillOn:pillOff}">검수완료</span>
                <span onclick="adminToggleOrderCheck('${o.id}','loaded',${!loadedChk})" style="${loadedChk?pillOn:pillOff}">적재완료</span>
                <span onclick="adminToggleOrderCheck('${o.id}','delivered',${!deliveredChk})" style="${deliveredChk?pillOn:pillOff}">배송완료</span>`;
        }
        const _anyDone = isDone || loadedChk || deliveredChk || courierChk;
        html += `<div style="padding:10px 12px; border-bottom:1px solid #f1f5f9; font-size:14px; ${_anyDone?'background:#f0fdf4;border-left:3px solid #10b981;':''}">
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                <div style="flex:1; min-width:220px;">
                    <div><span style="font-weight:700;">${o.manager_name||'-'}</span> <span style="color:#6366f1;">${o.phone || ''}</span> ${installInfo ? `<span style="background:#ede9fe; color:#6d28d9; padding:2px 6px; border-radius:3px; font-size:12px;">${installInfo.start}~${installInfo.end}</span>` : ''}</div>
                    ${o.address ? `<div style="color:#64748b; font-size:12px; margin-top:3px;">${o.address}</div>` : ''}
                </div>
                <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
                    ${actionPills}
                    ${_photoUrls.length ? `<span onclick="adminViewPhotos('${o.id}', ${JSON.stringify(_photoUrls).replace(/"/g,'&quot;')})" style="${pillBase}background:#0ea5e9;color:#fff;border-color:#0284c7;font-size:11px;height:24px;padding:0 10px;min-width:auto;">📸 ${_photoUrls.length}</span>` : ''}
                </div>
                <div style="display:flex; align-items:center; gap:6px; justify-content:flex-end;">
                    ${driver ? `<span style="color:#059669; font-size:12px;">🚛${driver.name}</span>` : ''}
                    ${isDone ? '<span style="color:#22c55e;">✅</span>' : `<span style="color:#94a3b8; font-size:11px;">${o.status||''}</span>`}
                    <button style="background:#f0f4ff; border:1px solid #c7d2fe; color:#4f46e5; border-radius:4px; font-size:11px; padding:2px 6px; cursor:pointer;" onclick="openDeliveryDateEdit('${o.id}','${o.delivery_target_date||''}')" title="배송일 변경">📅</button>
                </div>
            </div>
        </div>`;
    });
    html += '</div></div>';
    return html;
}

// ── 사진 일괄 다운로드 (날짜 범위) ──
window.openBulkPhotoDownload = () => {
    const today = new Date().toISOString().split('T')[0];
    const wk = new Date(); wk.setDate(wk.getDate()-7); const wkStr = wk.toISOString().split('T')[0];
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:30000;display:flex;align-items:center;justify-content:center;';
    ov.onclick = (e) => { if (e.target===ov) ov.remove(); };
    ov.innerHTML = `<div style="background:#fff;border-radius:12px;padding:24px;min-width:380px;max-width:520px;">
        <h3 style="margin:0 0 14px;">📥 설치/철거 사진 일괄 다운로드</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
            <div><label style="font-size:12px;color:#64748b;">시작일</label><input type="date" id="bulkPhFrom" value="${wkStr}" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;"></div>
            <div><label style="font-size:12px;color:#64748b;">종료일</label><input type="date" id="bulkPhTo" value="${today}" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;"></div>
        </div>
        <div id="bulkPhStatus" style="font-size:13px;color:#475569;margin-bottom:10px;min-height:20px;"></div>
        <div style="display:flex;gap:8px;">
            <button onclick="this.closest('[data-bulk]').remove()" style="flex:1;padding:10px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;">취소</button>
            <button id="bulkPhStart" style="flex:2;padding:10px;background:#0ea5e9;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;">다운로드 시작</button>
        </div>
    </div>`;
    ov.dataset.bulk = '1';
    document.body.appendChild(ov);
    document.getElementById('bulkPhStart').onclick = async () => {
        const from = document.getElementById('bulkPhFrom').value;
        const to = document.getElementById('bulkPhTo').value;
        const stat = document.getElementById('bulkPhStatus');
        if (!from || !to) { stat.textContent='날짜를 선택하세요'; stat.style.color='#dc2626'; return; }
        stat.textContent = '주문 조회중...'; stat.style.color = '#475569';
        try {
            const { data } = await sb.from('orders')
                .select('id, manager_name, delivery_target_date, admin_note')
                .gte('delivery_target_date', from)
                .lte('delivery_target_date', to);
            const allUrls = [];
            (data||[]).forEach(o => {
                const m = (o.admin_note||'').match(/\[PHOTOS:([^\]]+)\]/);
                if (!m) return;
                m[1].split(',').filter(Boolean).forEach(u => allUrls.push({ url: u, name: `${o.delivery_target_date}_${(o.manager_name||'').replace(/[^\w가-힣]/g,'_')}_${o.id}_${allUrls.length}.jpg` }));
            });
            if (allUrls.length === 0) { stat.textContent='해당 기간에 사진이 없습니다.'; stat.style.color='#64748b'; return; }
            stat.textContent = `${allUrls.length}장 다운로드 중... (개별 저장됨, 브라우저가 묻거든 모두 허용 클릭)`;
            for (let i=0; i<allUrls.length; i++) {
                const a = document.createElement('a');
                a.href = allUrls[i].url;
                a.download = allUrls[i].name;
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                a.remove();
                stat.textContent = `다운로드 중... ${i+1}/${allUrls.length}`;
                await new Promise(r => setTimeout(r, 250));
            }
            stat.textContent = `✓ ${allUrls.length}장 다운로드 완료`;
            stat.style.color = '#059669';
        } catch (e) { stat.textContent = '오류: ' + e.message; stat.style.color='#dc2626'; }
    };
};

// ── 사진 뷰어 모달 ──
window.adminViewPhotos = function(orderId, urls) {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:30000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;overflow:auto;';
    ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    const close = document.createElement('button');
    close.textContent = '✕ 닫기';
    close.style.cssText = 'position:fixed;top:20px;right:20px;padding:10px 20px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;z-index:1;';
    close.onclick = () => ov.remove();
    ov.appendChild(close);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;max-width:1400px;width:100%;';
    urls.forEach(u => {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'background:#fff;border-radius:10px;overflow:hidden;';
        wrap.innerHTML = `<img src="${u}" style="width:100%;height:auto;display:block;cursor:zoom-in;" onclick="window.open('${u}','_blank')"><a href="${u}" download style="display:block;padding:8px;text-align:center;background:#0284c7;color:#fff;text-decoration:none;font-weight:700;">📥 다운로드</a>`;
        grid.appendChild(wrap);
    });
    ov.appendChild(grid);
    document.body.appendChild(ov);
};

// ── 검수/배송 체크 토글 (admin_note에 [CHK:insp=1] / [CHK:dlv=1] 마커) ──
window.adminToggleOrderCheck = async (orderId, kind, checked) => {
    try {
        const { data } = await sb.from('orders').select('admin_note').eq('id', orderId).maybeSingle();
        let note = (data && data.admin_note) || '';
        const re = new RegExp(`\\[CHK:${kind}=1\\]`, 'g');
        note = note.replace(re, '');
        if (checked) note = (note + ` [CHK:${kind}=1]`).trim();
        await sb.from('orders').update({ admin_note: note }).eq('id', orderId);
        showToast(`${kind==='insp'?'검수':'배송'} ${checked?'체크':'해제'}`, 'success', 1500);
        // 모달 재렌더로 시각 즉시 반영
        if (window._adminSlotDate) openAdminSlotModal(window._adminSlotDate);
    } catch (e) {
        showToast('체크 실패: ' + e.message, 'error');
    }
};

// ── 관리자 설치 예약 제거 ──
window.adminRemoveInstallation = async (orderId, dateStr) => {
    if (!confirm('이 주문의 설치 시간 예약을 제거하시겠습니까?')) return;
    try {
        await sb.from('orders').update({ installation_time: null }).eq('id', orderId);
        showToast('설치 예약 제거 완료', 'success');
        openAdminSlotModal(dateStr);
        renderAdminCalendar();
    } catch (e) {
        showToast('제거 실패: ' + e.message, 'error');
    }
};

// ── 관리자 스케줄 차단 추가 ──
window.adminAddSlotBlock = async () => {
    const dateStr = window._adminSlotDate;
    const time = document.getElementById('adminSlotTime').value;
    const type = document.getElementById('adminSlotType').value;
    const memo = document.getElementById('adminSlotMemo').value || '관리자 차단';
    if (!dateStr || !time) return;

    try {
        const blocksToAdd = type === 'block_all' ? ADMIN_MAX_TEAMS : (type === 'block2' ? 2 : 1);
        for (let i = 0; i < blocksToAdd; i++) {
            await sb.from('orders').insert({
                delivery_target_date: dateStr,
                installation_time: time,
                total_amount: 1000000,
                manager_name: `[차단] ${memo}`,
                phone: '-',
                status: '관리자차단',
                payment_status: '-',
                items: [],
                site_code: 'KR'
            });
        }
        showToast(`${time} 슬롯 차단 완료 (${blocksToAdd}팀)`, 'success');
        document.getElementById('adminSlotMemo').value = '';
        openAdminSlotModal(dateStr);
        renderAdminCalendar();
    } catch (e) {
        showToast('차단 추가 실패: ' + e.message, 'error');
    }
};

// ── 동그라미 클릭: 개별 팀 차단 추가/해제 ──
window.adminToggleSlotBlock = async (dateStr, time, teamNo, blockOrderId) => {
    try {
        if (blockOrderId) {
            // 차단 해제
            await sb.from('orders').delete().eq('id', blockOrderId);
            showToast(`${time} ${teamNo}팀 차단 해제`, 'success');
        } else {
            // 차단 추가
            const memo = (document.getElementById('adminSlotMemo')?.value || '관리자 차단').trim();
            const { error } = await sb.from('orders').insert({
                delivery_target_date: dateStr,
                installation_time: time,
                total_amount: 1000000,
                manager_name: `[차단] ${memo}`,
                phone: '-',
                status: '관리자차단',
                payment_status: '-',
                items: [],
                site_code: 'KR'
            });
            if (error) throw error;
            showToast(`${time} 차단 추가 (${teamNo}팀째)`, 'success');
        }
        openAdminSlotModal(dateStr);
        renderAdminCalendar();
    } catch (e) {
        showToast('처리 실패: ' + e.message, 'error');
    }
};

// ── 그날 전체 시간대 일괄 차단 ──
window.adminBlockAllDay = async (teams) => {
    const dateStr = window._adminSlotDate;
    if (!dateStr) return;
    if (!confirm(`${dateStr} 전체 시간대(${ADMIN_SLOTS.length}개)에 ${teams}팀씩 차단합니다. 진행하시겠습니까?`)) return;

    const memo = (document.getElementById('adminSlotMemo')?.value || '일괄 차단').trim();
    try {
        const rows = [];
        ADMIN_SLOTS.forEach(time => {
            for (let i = 0; i < teams; i++) {
                rows.push({
                    delivery_target_date: dateStr,
                    installation_time: time,
                    total_amount: 1000000,
                    manager_name: `[차단] ${memo}`,
                    phone: '-',
                    status: '관리자차단',
                    payment_status: '-',
                    items: [],
                    site_code: 'KR'
                });
            }
        });
        const { error } = await sb.from('orders').insert(rows);
        if (error) throw error;
        showToast(`${dateStr} 전체 ${ADMIN_SLOTS.length}개 시간대에 ${teams}팀씩 차단 완료 (총 ${rows.length}건)`, 'success');
        if (document.getElementById('adminSlotMemo')) document.getElementById('adminSlotMemo').value = '';
        openAdminSlotModal(dateStr);
        renderAdminCalendar();
    } catch (e) {
        showToast('일괄 차단 실패: ' + e.message, 'error');
    }
};

// ── 배송일 변경 팝업 ──
window.openDeliveryDateEdit = (orderId, currentDate) => {
    // 간단한 팝업으로 날짜 선택
    const modal = document.createElement('div');
    modal.id = '_deliveryDateModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:10000;';
    modal.innerHTML = `
        <div style="background:white; border-radius:12px; padding:24px; min-width:340px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <h3 style="margin:0 0 16px 0; font-size:18px; color:#1e293b;">📅 배송일 변경</h3>
            <div style="margin-bottom:12px; color:#64748b; font-size:13px;">주문번호: <b style="color:#4f46e5;">${orderId}</b></div>
            <div style="margin-bottom:8px; font-size:13px; color:#64748b;">현재 배송일: <b style="color:#e11d48;">${currentDate || '미지정'}</b></div>
            <input type="date" id="_newDeliveryDate" value="${currentDate}" style="width:100%; padding:10px 12px; border:2px solid #e2e8f0; border-radius:8px; font-size:15px; margin-bottom:16px;">
            <div style="display:flex; gap:8px;">
                <button onclick="document.getElementById('_deliveryDateModal').remove()" style="flex:1; padding:10px; border:1px solid #e2e8f0; border-radius:8px; background:white; cursor:pointer; font-size:14px;">취소</button>
                <button onclick="_saveDeliveryDate('${orderId}')" style="flex:1; padding:10px; border:none; border-radius:8px; background:#4f46e5; color:white; cursor:pointer; font-size:14px; font-weight:bold;">변경</button>
                ${currentDate ? `<button onclick="_clearDeliveryDate('${orderId}')" style="padding:10px 14px; border:none; border-radius:8px; background:#ef4444; color:white; cursor:pointer; font-size:14px;">삭제</button>` : ''}
            </div>
            <div style="margin-top:12px; padding:10px; background:#fffbeb; border-radius:6px; font-size:12px; color:#92400e;">
                ⚠️ 배송일 변경 시 작업지시서가 새로 생성됩니다.
            </div>
        </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
};

window._saveDeliveryDate = async (orderId) => {
    const newDate = document.getElementById('_newDeliveryDate').value;
    if (!newDate) { showToast('날짜를 선택해주세요.', 'warn'); return; }

    try {
        showLoading(true);
        // 1. 배송일 업데이트
        const { error } = await sb.from('orders').update({ delivery_target_date: newDate }).eq('id', orderId);
        if (error) throw error;

        // 2. 작업지시서 새로 생성
        try {
            await regenerateWorkOrder(orderId);
        } catch(e2) {
            console.warn('작업지시서 재생성 실패 (수동 생성 필요):', e2);
        }

        document.getElementById('_deliveryDateModal')?.remove();
        showToast(`배송일이 ${newDate}로 변경되었습니다. 작업지시서가 새로 생성됩니다.`, 'success');
        loadOrders();
        if (typeof renderAdminCalendar === 'function') renderAdminCalendar();
        // 캘린더 슬롯 모달이 열려있으면 새로고침
        if (window._adminSlotDate && document.getElementById('adminSlotModal')?.style.display === 'flex') {
            openAdminSlotModal(window._adminSlotDate);
        }
    } catch (e) {
        showToast('배송일 변경 실패: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
};

window._clearDeliveryDate = async (orderId) => {
    if (!confirm('배송일을 삭제하시겠습니까?')) return;
    try {
        showLoading(true);
        await sb.from('orders').update({ delivery_target_date: null }).eq('id', orderId);
        document.getElementById('_deliveryDateModal')?.remove();
        showToast('배송일이 삭제되었습니다.', 'success');
        loadOrders();
        if (typeof renderAdminCalendar === 'function') renderAdminCalendar();
        if (window._adminSlotDate && document.getElementById('adminSlotModal')?.style.display === 'flex') {
            openAdminSlotModal(window._adminSlotDate);
        }
    } catch (e) {
        showToast('삭제 실패: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
};

// 작업지시서 재생성 (배송일 변경 시)
async function regenerateWorkOrder(orderId) {
    const { data: order } = await sb.from('orders')
        .select('id, manager_name, phone, address, request_note, delivery_target_date, created_at, items, files, total_amount, discount_amount, site_code')
        .eq('id', orderId).single();
    if (!order) return;

    // addon DB 로드
    const { data: addons } = await sb.from('admin_addons').select('code, name, name_kr, name_jp, price');
    const addonDB = {};
    if (addons) addons.forEach(a => addonDB[a.code] = a);

    // jsPDF 로드 + 소재 캐시
    await loadJsPDF();
    if (Object.keys(_materialCache).length === 0) await _loadMaterialCache();

    // 기존 작업지시서를 '_old' 마크 (삭제 대신 보존)
    const files = order.files || [];
    const updatedFiles = files.map(f => {
        if (f.type === 'order_sheet') return { ...f, type: 'order_sheet_old', note: `배송일변경으로_교체_${new Date().toISOString().slice(0,10)}` };
        return f;
    });

    // 새 작업지시서 생성 (기존 복구 함수 재활용)
    const blob = await generateRecoveryOrderSheet(order, addonDB);
    if (blob) {
        const ts = Date.now();
        const path = `orders/${orderId}/order_sheet_${ts}.pdf`;
        const { error: upErr } = await sb.storage.from('orders').upload(path, blob, { upsert: true });
        if (!upErr) {
            const { data: urlData } = sb.storage.from('orders').getPublicUrl(path);
            updatedFiles.push({ type: 'order_sheet', url: urlData.publicUrl, name: '작업지시서.pdf', created_at: new Date().toISOString() });
        }
    }

    await sb.from('orders').update({ files: updatedFiles }).eq('id', orderId);
}

// [헬퍼] 배송 데이터 업데이트
window.updateTaskDB = async (orderId, field, value) => {
    const valToSave = value === "" ? null : value;
    try {
        const { error } = await sb.from('orders').update({ [field]: valToSave }).eq('id', orderId);
        if (error) throw error;
    } catch (e) {
        showToast("업데이트 실패: " + e.message, "error");
    }
};

// 설치 예약 정보 표시 헬퍼
function getInstallationDisplayInfo(order) {
    if (!order.installation_time) return null;
    const SLOTS = ["08:00","10:00","12:00","14:00","16:00","18:00","20:00"];
    const startIdx = SLOTS.indexOf(order.installation_time);
    if (startIdx === -1) return null;
    const total = order.total_amount || 0;
    let slots = total >= 5000000 ? 7 : (total >= 3000000 ? 2 : 1);
    const endIdx = Math.min(startIdx + slots, SLOTS.length);
    const endTime = endIdx < SLOTS.length ? SLOTS[endIdx] : '22:00';
    return {
        start: order.installation_time,
        end: endTime,
        duration: slots === 7 ? '종일' : `${slots * 2}시간`,
        slots: slots
    };
}

window.updateOrderStaff = async (id, role, selectEl) => {
    const val = selectEl.value;

    // 특수 값 "__HQ__" → 본사 지정 (staff_manager_id=null + admin_note에 [고객지정] 본사 마커)
    if (role === 'manager' && val === '__HQ__') {
        if (!_isPrivileged) { showToast("권한이 없습니다.", "error"); return; }
        const { data: cur } = await sb.from('orders').select('admin_note').eq('id', id).maybeSingle();
        let note = cur?.admin_note || '';
        if (!note.includes('[고객지정] 본사')) note = (note ? note + '\n' : '') + '[고객지정] 본사';
        const { error } = await sb.from('orders').update({ staff_manager_id: null, admin_note: note }).eq('id', id);
        if (error) { showToast("본사 지정 실패: " + error.message, "error"); return; }
        selectEl.style.backgroundColor = '#0ea5e9';
        selectEl.style.color = '#ffffff';
        selectEl.style.borderColor = '#0284c7';
        selectEl.style.fontWeight = 'bold';
        showToast("🏢 본사로 지정됨", "success");
        return;
    }

    const field = role === 'manager' ? 'staff_manager_id' : 'staff_driver_id';

    // 매니저로 바꾸는 경우 — 기존 본사 마커가 있으면 제거
    const updatePayload = { [field]: val || null };
    if (role === 'manager' && val) {
        const { data: cur } = await sb.from('orders').select('admin_note').eq('id', id).maybeSingle();
        const note = cur?.admin_note || '';
        if (note.includes('[고객지정] 본사')) {
            updatePayload.admin_note = note.replace(/\n?\[고객지정\] 본사/g, '').trim();
        }
    }

    // 1. DB 업데이트 (비동기 처리하되 UI는 먼저 반응)
    sb.from('orders').update(updatePayload).eq('id', id).then(({ error }) => {
        if(error) showToast("담당자 변경 실패: " + error.message, "error");
    });

    // 2. 선택된 스태프 정보 찾기
    const staff = staffList.find(s => String(s.id) === String(val));

    // 3. UI 전체 색상 즉시 적용
    if (staff && staff.color) {
        selectEl.style.backgroundColor = staff.color;
        selectEl.style.color = '#ffffff';
        selectEl.style.borderColor = staff.color;
        selectEl.style.fontWeight = 'bold';
    } else {
        selectEl.style.backgroundColor = '#ffffff';
        selectEl.style.color = '#334155';
        selectEl.style.borderColor = '#e2e8f0';
        selectEl.style.fontWeight = 'normal';
    }

    // ★ 매니저 배정 후 즉시 잠금 (변경 불가) — 특수 관리자는 예외
    if (role === 'manager' && val && !_isPrivileged) {
        selectEl.disabled = true;
        selectEl.style.cursor = 'not-allowed';
        selectEl.style.opacity = '0.85';
    }
};

// ═══ 증빙 정보 모달 ═══
window.openReceiptInfo = async (orderId) => {
    const { data: order } = await sb.from('orders').select('receipt_info, manager_name, total_amount').eq('id', orderId).single();
    const ri = order?.receipt_info;
    if (!ri || ri.type === 'none') { showToast('증빙 정보 없음', 'warn'); return; }
    const typeLabel = ri.type === 'tax_invoice' ? '📄 세금계산서' : ri.type === 'cash_receipt_biz' ? '🧾 현금영수증 (지출증빙)' : '🧾 현금영수증 (개인소득공제)';
    let html = `<div style="padding:24px; max-width:480px; margin:0 auto;">
        <h3 style="margin:0 0 16px; font-size:18px;">${typeLabel}</h3>
        <div style="background:#f8fafc; padding:16px; border-radius:10px; font-size:14px; line-height:2;">`;
    if (ri.type === 'tax_invoice') {
        html += `<b>사업자번호:</b> ${ri.biz_number||'-'}<br>
            <b>회사명:</b> ${ri.company_name||'-'}<br>
            <b>대표자명:</b> ${ri.rep_name||'-'}<br>
            <b>업태:</b> ${ri.biz_type||'-'}<br>
            <b>종목:</b> ${ri.biz_category||'-'}<br>
            <b>사업장주소:</b> ${ri.biz_address||'-'}<br>
            <b>이메일:</b> ${ri.email||'-'}`;
    } else {
        html += `<b>식별번호:</b> ${ri.id_number||'-'}`;
    }
    html += `</div><div style="margin-top:8px; font-size:12px; color:#666;">주문자: ${order.manager_name||'-'} / 금액: ${(order.total_amount||0).toLocaleString()}원</div>
        <button onclick="this.closest('.modal-bg').remove()" style="margin-top:16px; width:100%; padding:12px; background:#6366f1; color:#fff; border:none; border-radius:8px; font-size:15px; font-weight:bold; cursor:pointer;">닫기</button></div>`;
    const modal = document.createElement('div');
    modal.className = 'modal-bg';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `<div style="background:#fff;border-radius:16px;max-width:500px;width:90%;max-height:80vh;overflow-y:auto;">${html}</div>`;
    modal.onclick = e => { if(e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
};

// ═══ 입금/취소 모달 ═══
window.openDepositModal = (orderId, customerName, totalAmount) => {
    const existing = document.getElementById('depositModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'depositModal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:10000;display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:28px 32px;width:420px;max-width:90vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
                <h3 style="margin:0;font-size:18px;color:#1e293b;">주문 #${orderId}</h3>
                <button onclick="document.getElementById('depositModal').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">&times;</button>
            </div>
            <div style="background:#f8fafc;border-radius:10px;padding:14px;margin-bottom:18px;">
                <div style="font-size:14px;color:#475569;"><b>${customerName}</b></div>
                <div style="font-size:18px;font-weight:bold;color:#1e293b;margin-top:4px;">${Number(totalAmount).toLocaleString()}원</div>
            </div>
            <div style="margin-bottom:16px;">
                <label style="font-size:13px;font-weight:600;color:#475569;display:block;margin-bottom:6px;">메모 (선택)</label>
                <textarea id="depositMemo" rows="3" style="width:100%;border:1px solid #e2e8f0;border-radius:8px;padding:10px;font-size:13px;resize:none;box-sizing:border-box;" placeholder="입금자명, 취소사유 등 메모"></textarea>
            </div>
            <div style="display:flex;gap:10px;">
                <button onclick="processDeposit('${orderId}','confirm')" style="flex:1;padding:14px;font-size:15px;font-weight:bold;border:none;border-radius:10px;cursor:pointer;background:#15803d;color:white;">💰 입금처리</button>
                <button onclick="processDeposit('${orderId}','cancel')" style="flex:1;padding:14px;font-size:15px;font-weight:bold;border:none;border-radius:10px;cursor:pointer;background:#dc2626;color:white;">✕ 취소처리</button>
            </div>
        </div>
    `;
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    document.body.appendChild(modal);
};

window.processDeposit = async (orderId, action) => {
    const memo = document.getElementById('depositMemo')?.value.trim() || '';
    const now = new Date().toLocaleString('ko-KR');
    const memoLine = memo ? `[${now}] ${memo}` : '';

    try {
        // 기존 request_note 가져오기
        const { data: ord } = await sb.from('orders').select('request_note').eq('id', orderId).maybeSingle();
        let noteArr = [];
        if (ord?.request_note) noteArr.push(ord.request_note);
        if (memoLine) noteArr.push(memoLine);

        if (action === 'confirm') {
            await sb.from('orders').update({
                payment_status: '결제완료',
                request_note: noteArr.length ? noteArr.join('\n') : ord?.request_note || null
            }).eq('id', orderId);
            await creditReferralBonus(orderId);
            // 2026-06-11: 디자인 마켓 의뢰 연동
            const r = await _markDesignBidPaidIfLinked(orderId);
            const _extraMsg = r.matched ? ' (디자인 마켓 결제완료 동시 처리)' : '';
            showToast('입금처리 완료 → 결제완료' + _extraMsg, 'success');
        } else {
            const cancelNote = noteArr.length ? noteArr.join('\n') : (ord?.request_note || '');
            await sb.from('orders').update({
                status: '취소됨',
                payment_status: '주문취소',
                request_note: cancelNote ? cancelNote : '[관리자 취소]'
            }).eq('id', orderId);
            showToast('취소처리 완료', 'success');
        }
    } catch (e) {
        showToast('처리 실패: ' + e.message, 'error');
    }
    document.getElementById('depositModal')?.remove();
    loadOrders();
    updateCancelReqBadge();
};

// [수정됨] 월별 매출 정산 엑셀 다운로드 (결제일, 담당매니저 추가)
window.downloadMonthlyExcel = async () => {
    // 1. HTML에 있는 월 선택 박스(id="excelMonth") 값 가져오기
    const monthInput = document.getElementById('excelMonth');
    const siteFilter = document.getElementById('filterSite') ? document.getElementById('filterSite').value : 'all';

    // 월 선택이 안 되어있으면 오늘 날짜 기준으로 설정
    let targetYear, targetMonth;
    
    if (monthInput && monthInput.value) {
        [targetYear, targetMonth] = monthInput.value.split('-');
    } else {
        const now = new Date();
        targetYear = now.getFullYear();
        targetMonth = String(now.getMonth() + 1).padStart(2, '0');
    }

    // 2. 해당 월의 시작일(1일)과 마지막 날 계산
    const startDate = `${targetYear}-${targetMonth}-01`;
    const lastDay = new Date(targetYear, targetMonth, 0).getDate(); 
    const endDate = `${targetYear}-${targetMonth}-${lastDay}`;

    if(!confirm(`${targetYear}년 ${targetMonth}월 (${startDate} ~ ${endDate})\n전체 주문 데이터를 다운로드하시겠습니까?`)) return;
    showLoading(true);

    try {
        // [중요] 매니저 이름을 찾기 위해 스태프 목록이 비어있다면 먼저 로드
        if (staffList.length === 0) {
            const { data: sData } = await sb.from('admin_staff').select('id, name, role, color');
            staffList = sData || [];
        }

        // 3. 쿼리 구성
        let query = sb.from('orders')
            .select('id, status, total_amount, items, created_at, payment_status, payment_method, manager_name, phone, address, site_code, staff_manager_id, staff_driver_id, delivery_target_date')
            .gte('created_at', startDate + 'T00:00:00')
            .lte('created_at', endDate + 'T23:59:59')
            .order('created_at', { ascending: false });

        query = query.neq('status', '임시작성');

        if (siteFilter !== 'all') {
            query = query.eq('site_code', siteFilter);
        }

        const { data, error } = await query;
        if(error) throw error;

        if(!data || data.length === 0) {
            showToast("해당 기간에 조회된 주문 내역이 없습니다.", "info");
            showLoading(false);
            return;
        }

        // 4. 엑셀 데이터 매핑
        const excelData = data.map(o => {
            // 상품 목록 텍스트 변환
            let itemText = '';
            try {
                const items = typeof o.items === 'string' ? JSON.parse(o.items) : (o.items || []);
                itemText = items.map(i => `${i.productName || '상품'}(${i.qty})`).join(', ');
            } catch(e) {}

            // [추가] 담당 매니저 이름 찾기
            const managerObj = staffList.find(s => s.id == o.staff_manager_id);
            const managerName = managerObj ? managerObj.name : '미지정';

            // [추가] 결제일 포맷팅 (payment_date 컬럼이 없으면 payment_updated_at 등을 사용하거나, 없으면 - 처리)
            // DB에 payment_date 컬럼이 있다면 그것을 쓰고, 없다면 상태 변경일을 쓰거나 빈칸 처리
            let payDate = '-';
            if (o.payment_date) {
                payDate = new Date(o.payment_date).toLocaleDateString();
            } else if (o.payment_status === '결제완료' || o.payment_status === '입금확인') {
                // 결제일 컬럼이 따로 없고 결제가 완료된 상태라면, 수정일(updated_at)을 임시로 사용하거나 빈칸
                // 여기서는 데이터가 있으면 표시하고 없으면 - 로 둡니다.
                payDate = o.updated_at ? new Date(o.updated_at).toLocaleDateString() : '-'; 
            }

            return {
                "주문번호": o.id,
                "사이트": o.site_code || 'KR',
                "주문일자": new Date(o.created_at).toLocaleDateString(),
                "결제일": payDate,           // [NEW] 결제일
                "담당매니저": managerName,   // [NEW] 담당 매니저
                "고객명": o.manager_name,
                "연락처": o.phone,
                "주문내역": itemText,
                "총금액": o.total_amount || 0,
                "할인액": o.discount_amount || 0,
                "실결제액": o.actual_payment || o.total_amount || 0,
                "결제상태": o.payment_status || '-',
                "현재상태": o.status,
                "배송요청일": o.delivery_target_date || '-'
            };
        });

        // 5. 엑셀 파일 생성 (SheetJS)
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(excelData);

        // 컬럼 너비 설정 (순서에 맞춰 조정)
        ws['!cols'] = [
            { wch: 8 },  // 주문번호
            { wch: 6 },  // 사이트
            { wch: 12 }, // 주문일자
            { wch: 12 }, // [NEW] 결제일
            { wch: 10 }, // [NEW] 담당매니저
            { wch: 10 }, // 고객명
            { wch: 15 }, // 연락처
            { wch: 40 }, // 주문내역
            { wch: 12 }, // 총금액
            { wch: 10 }, // 할인액
            { wch: 12 }, // 실결제액
            { wch: 10 }, // 결제상태
            { wch: 10 }, // 현재상태
            { wch: 12 }  // 배송요청일
        ];

        XLSX.utils.book_append_sheet(wb, ws, `${targetMonth}월_매출정산`);
        XLSX.writeFile(wb, `매출정산_${targetYear}_${targetMonth}.xlsx`);

    } catch (e) {
        console.error(e);
        showToast("다운로드 실패: " + e.message, "error");
    } finally {
        showLoading(false);
    }
};
// [추가] 입찰 본사 직권 처리 (파트너 입찰 막기)
// ============================================================
// [수동주문] 모달 열기/닫기 + 등록
// ============================================================
window.openManualOrderModal = () => {
    // order_management.html에서는 showSection으로 오버라이드됨
    // global_admin.html에서는 모달을 사용
    const modal = document.getElementById('manualOrderModal');
    if (modal && modal.querySelector('.modal-box')) {
        document.getElementById('moSource').value = 'STORE';
        document.getElementById('moName').value = '';
        document.getElementById('moPhone').value = '';
        document.getElementById('moAddress').value = '';
        document.getElementById('moItems').value = '';
        document.getElementById('moAmount').value = '';
        document.getElementById('moDelivery').value = '';
        document.getElementById('moNote').value = '';
        document.getElementById('moFiles').value = '';
        modal.style.display = 'flex';
    }
};

// 2026-08-21: 수동주문 회원 검색 (버그#34 1단계) — profiles 이름/이메일/연락처/상호 검색 → user_id 연결
let _moSearchTimer = null;
let _moLastResults = [];
window._moSearchMembers = function () {
    clearTimeout(_moSearchTimer);
    var inp = document.getElementById('moMemberSearch');
    var box = document.getElementById('moMemberResults');
    var q = (inp && inp.value || '').trim();
    if (q.length < 2) { if (box) box.style.display = 'none'; return; }
    _moSearchTimer = setTimeout(async function () {
        try {
            var like = '%' + q.replace(/[%,()]/g, '') + '%';
            // (1) profiles: 아이디/이메일/연락처/상호
            var pRes = await sb.from('profiles')
                .select('id, email, username, phone, biz_name')
                .or('username.ilike.' + like + ',email.ilike.' + like + ',phone.ilike.' + like + ',biz_name.ilike.' + like)
                .limit(15);
            // (2) 실제 고객 이름은 profiles 가 아니라 orders.manager_name(주문자명)에 있는 경우가 대부분
            //     → 주문내역(이름/연락처)까지 검색해서 그 주문의 user_id 로 회원 계정에 연결
            var oRes = await sb.from('orders')
                .select('user_id, manager_name, phone, created_at')
                .neq('status', '임시작성')
                .or('manager_name.ilike.' + like + ',phone.ilike.' + like)
                .order('created_at', { ascending: false })
                .limit(120);
            var merged = [];        // {id,email,username,phone,biz_name,name}
            var byUid = {};         // user_id -> merged index (회원 중복 제거)
            var seenGuest = {};     // name|phone -> true (비회원 중복 제거)
            function pushRow(r) { var idx = merged.length; merged.push(r); if (r.id) byUid[r.id] = idx; return idx; }
            (pRes.data || []).forEach(function (m) {
                pushRow({ id: m.id, email: m.email, username: m.username, phone: m.phone, biz_name: m.biz_name, name: m.username || m.biz_name || (m.email || '').split('@')[0] || '' });
            });
            var needEmailUids = [];
            (oRes.data || []).forEach(function (o) {
                var nm = (o.manager_name || '').trim();
                if (o.user_id && byUid.hasOwnProperty(o.user_id)) {
                    var ex = merged[byUid[o.user_id]];
                    if (!ex.name && nm) ex.name = nm;      // profiles 이름이 비어있으면 주문자명으로 보강
                    if (!ex.phone && o.phone) ex.phone = o.phone;
                    return;
                }
                if (o.user_id) {
                    pushRow({ id: o.user_id, email: null, username: null, phone: o.phone, biz_name: null, name: nm });
                    needEmailUids.push(o.user_id);
                } else {
                    if (!nm) return;
                    var key = nm + '|' + (o.phone || '');
                    if (seenGuest[key]) return;
                    seenGuest[key] = true;
                    pushRow({ id: null, email: null, username: null, phone: o.phone, biz_name: null, name: nm });
                }
            });
            // orders 로만 찾은 회원 이메일 보강
            if (needEmailUids.length) {
                var uniq = needEmailUids.filter(function (v, i) { return needEmailUids.indexOf(v) === i; }).slice(0, 30);
                var eRes = await sb.from('profiles').select('id, email').in('id', uniq);
                var emap = {}; (eRes.data || []).forEach(function (p) { emap[p.id] = p.email; });
                merged.forEach(function (r) { if (r.id && !r.email && emap[r.id]) r.email = emap[r.id]; });
            }
            merged = merged.slice(0, 25);
            _moLastResults = merged;
            if (!box) return;
            if (merged.length === 0) {
                box.innerHTML = '<div style="padding:10px; color:#94a3b8; font-size:12px;">검색 결과 없음</div>';
            } else {
                box.innerHTML = merged.map(function (m, i) {
                    var nm = m.name || (m.email || '').split('@')[0] || '(이름없음)';
                    var parts = [m.email, m.phone].filter(Boolean);
                    if (!m.id) parts.push('비회원 · 주문기록');
                    var meta = parts.join(' · ');
                    return '<div onclick="window._moSelectMember(' + i + ')" style="padding:9px 12px; cursor:pointer; border-bottom:1px solid #f1f5f9; font-size:13px;" onmouseover="this.style.background=\'#f8fafc\'" onmouseout="this.style.background=\'#fff\'"><b>' + _esc(nm) + '</b> <span style="color:#64748b; font-size:11.5px;">' + _esc(meta) + '</span></div>';
                }).join('');
            }
            box.style.display = 'block';
        } catch (e) { console.warn('[moSearch]', e); }
    }, 250);
};
window._moSelectMember = function (i) {
    var m = _moLastResults[i];
    if (!m) return;
    var nm = m.name || m.username || m.biz_name || (m.email || '').split('@')[0] || '고객';
    var uid = document.getElementById('moUserId'); if (uid) uid.value = m.id || '';
    var nameEl = document.getElementById('moName'); if (nameEl) nameEl.value = nm;
    var phEl = document.getElementById('moPhone'); if (phEl && m.phone) phEl.value = m.phone;
    var box = document.getElementById('moMemberResults'); if (box) box.style.display = 'none';
    var srch = document.getElementById('moMemberSearch'); if (srch) srch.value = nm + (m.email ? ' (' + m.email + ')' : '');
    var sel = document.getElementById('moMemberSelected');
    if (sel) {
        sel.style.display = 'flex';
        var lbl = document.getElementById('moMemberSelectedLabel');
        if (lbl) lbl.textContent = m.id
            ? ('✅ 회원 연결: ' + nm + (m.email ? ' · ' + m.email : ''))
            : ('👤 비회원 주문: ' + nm + (m.phone ? ' · ' + m.phone : ''));
    }
};
window._moClearMember = function () {
    var uid = document.getElementById('moUserId'); if (uid) uid.value = '';
    var srch = document.getElementById('moMemberSearch'); if (srch) srch.value = '';
    var sel = document.getElementById('moMemberSelected'); if (sel) sel.style.display = 'none';
    var box = document.getElementById('moMemberResults'); if (box) box.style.display = 'none';
};
function _esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }

window.submitManualOrder = async () => {
    const source = document.getElementById('moSource').value;
    const name = document.getElementById('moName').value.trim();
    const phone = document.getElementById('moPhone').value.trim();
    const address = document.getElementById('moAddress').value.trim();
    const itemsText = document.getElementById('moItems').value.trim();
    const amount = parseInt(document.getElementById('moAmount').value) || 0;
    const delivery = document.getElementById('moDelivery').value;
    const note = document.getElementById('moNote').value.trim();
    const fileInput = document.getElementById('moFiles');

    if (!name) { alert('고객명을 입력하세요.'); return; }
    if (!itemsText) { alert('주문내역을 입력하세요.'); return; }
    if (amount <= 0) { alert('주문총액을 입력하세요.'); return; }

    showLoading(true);
    try {
        // 2026-08-21: 주문출처(사이트) 전체 지원 (버그#34)
        const _SRC_MAP = {
            STORE:    { name: '스마트스토어', pay: '스토어결제', site: 'STORE' },
            GODO:     { name: '고도몰',      pay: '고도몰결제', site: 'GODO' },
            KR:       { name: '카멜레온 KR', pay: '수동등록',   site: 'KR' },
            JP:       { name: '카멜레온 JP', pay: '수동등록',   site: 'JP' },
            US:       { name: '카멜레온 US', pay: '수동등록',   site: 'US' },
            INTERIOR: { name: '인테리어',    pay: '수동등록',   site: 'INTERIOR' }
        };
        const _sm = _SRC_MAP[source] || _SRC_MAP.STORE;
        const sourceName = _sm.name;
        const payMethod = _sm.pay;
        const _moUid = (document.getElementById('moUserId') || {}).value || null;
        // 2026-08-24 (버그#34 3단계): 고객 결제링크 발급 모드 — 미결제 주문서 생성 → 고객이 카드/무통장 선택 결제.
        const _payLink = !!(document.getElementById('moPayLink') && document.getElementById('moPayLink').checked);

        // items를 JSON 배열로 변환 (줄 단위로 분리)
        const lines = itemsText.split('\n').filter(l => l.trim());
        //   결제링크 모드: 각 항목을 manager_quote 로 마킹 + product 객체 부여 → 개인결제창 노출 +
        //   simple_order 카트에 상품명 정상 표시 + _soCalcItemPrice 가 order.total_amount 를 진실로 사용.
        const items = lines.map(line => {
            const nm = line.trim();
            if (!_payLink) return { productName: nm, qty: 1 };
            return {
                productName: nm, qty: 1, type: 'manager_quote',
                product: { name: nm, name_kr: nm, name_jp: nm, name_us: nm, category: 'manager_quote', code: 'manager_quote_manual', price: 0 }
            };
        });

        // DB 주문 생성
        //   결제링크 모드: 상담대기(미결제) + [MANAGER_QUOTE] 마커(개인결제창/결제대기배너 노출 조건)
        const _noteBase = note ? `[${sourceName}] ${note}` : `[${sourceName}]`;
        const _adminNote = _payLink ? `[MANAGER_QUOTE] 수동주문 결제링크 발급 — 고객 결제 대기 (${sourceName})` : null;
        const { data: orderData, error } = await sb.from('orders').insert([{
            manager_name: name,
            phone: phone,
            address: address,
            request_note: _noteBase,
            total_amount: amount,
            discount_amount: 0,
            items: items,
            status: '접수됨',
            payment_status: _payLink ? '상담대기' : '결제완료',
            payment_method: _payLink ? null : payMethod,
            admin_note: _adminNote,
            site_code: _sm.site,
            user_id: _moUid || null,   // 2026-08-21: 회원 연결 시 고객 주문내역에 반영 (버그#34)
            delivery_target_date: delivery || null,
            created_at: new Date().toISOString()
        }]).select();

        if (error) throw error;
        const orderId = orderData[0].id;

        // 파일 업로드
        if (fileInput.files.length > 0) {
            const files = [];
            for (const f of fileInput.files) {
                const ext = f.name.split('.').pop().toLowerCase();
                const safe = Date.now() + '-' + Math.random().toString(36).substr(2, 6) + '.' + ext;
                const path = `orders/${orderId}/${safe}`;
                const { error: upErr } = await sb.storage.from('orders').upload(path, f);
                if (!upErr) {
                    const { data: urlData } = sb.storage.from('orders').getPublicUrl(path);
                    files.push({ name: f.name, url: urlData.publicUrl, type: 'admin_added' });
                }
            }
            if (files.length > 0) {
                await sb.from('orders').update({ files }).eq('id', orderId);
            }
        }

        const _mm = document.getElementById('manualOrderModal'); if (_mm) _mm.style.display = 'none';
        if (_payLink) {
            // 2026-08-24 (버그#34 3단계): 고객에게 보낼 결제 URL 생성 (사이트별 도메인) → 복사 프롬프트.
            const _domainMap = { JP: 'https://www.cafe0101.com', US: 'https://www.cafe3355.com' };
            const _base = _domainMap[_sm.site] || 'https://www.cafe2626.com';
            const _payUrl = `${_base}/?quote=${orderId}`;
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(_payUrl);
            } catch (e) {}
            window.prompt(
                `✅ ${sourceName} 결제링크 주문서가 생성되었습니다 (주문번호: ${orderId}).${_moUid ? '\n회원 주문내역에도 반영됩니다.' : ''}\n\n아래 결제 링크를 고객에게 전달하세요. (클립보드에 복사됨)\n고객이 링크를 열면 카드/무통장 결제방식을 선택합니다.`,
                _payUrl
            );
        } else {
            alert(`✅ ${sourceName} 수동주문이 등록되었습니다.${_moUid ? ' (회원 주문내역 반영됨)' : ''} (주문번호: ${orderId})`);
        }
        try { if (window._moClearMember) window._moClearMember(); } catch (e) {}
        try { const _pl = document.getElementById('moPayLink'); if (_pl) _pl.checked = false; } catch (e) {}
        loadOrders();
    } catch (e) {
        console.error('[수동주문] 오류:', e);
        alert('주문 등록 실패: ' + e.message);
    } finally {
        showLoading(false);
    }
};

// ═══════════════════════════════════════════════════════
// [고객 정보 팝업] — 마일리지, 예치금, 메모, 주문내역
// ═══════════════════════════════════════════════════════
window.openCustomerInfo = async function(userId, name, phone) {
    // 이미 모달이 있으면 제거
    let modal = document.getElementById('customerInfoModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'customerInfoModal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:99999;display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `<div style="background:white;border-radius:16px;width:700px;max-width:95vw;max-height:90vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,0.3);"><div style="padding:20px 24px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;"><h3 style="margin:0;font-size:18px;">👤 고객 정보 — ${name}</h3><button onclick="document.getElementById('customerInfoModal').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#64748b;">✕</button></div><div id="customerInfoBody" style="padding:24px;"><div style="text-align:center;padding:40px;color:#94a3b8;">로딩중...</div></div></div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });

    const body = document.getElementById('customerInfoBody');

    try {
        // 1. 프로필 정보 (회원인 경우)
        let profile = null;
        if (userId) {
            const { data } = await sb.from('profiles').select('id, email, username, deposit, mileage, total_spend, admin_memo, created_at').eq('id', userId).maybeSingle();
            profile = data;
        }

        // 2. 해당 고객의 주문 내역 (이름+전화번호 기준)
        let orderQuery = sb.from('orders')
            .select('id, status, total_amount, created_at, payment_status, items, site_code, payment_method')
            .neq('status', '임시작성')
            .order('created_at', { ascending: false })
            .limit(30);
        if (userId) {
            orderQuery = orderQuery.eq('user_id', userId);
        } else {
            orderQuery = orderQuery.ilike('manager_name', name);
        }
        const { data: orders } = await orderQuery;

        // 3. 렌더링
        let html = '';

        // 고객 기본 정보
        html += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">`;
        html += `<div style="background:#f8fafc;padding:14px 16px;border-radius:10px;border:1px solid #e2e8f0;"><div style="font-size:11px;color:#64748b;margin-bottom:4px;">이름</div><div style="font-size:16px;font-weight:bold;">${name}</div></div>`;
        html += `<div style="background:#f8fafc;padding:14px 16px;border-radius:10px;border:1px solid #e2e8f0;"><div style="font-size:11px;color:#64748b;margin-bottom:4px;">전화번호</div><div style="font-size:16px;font-weight:bold;">${phone || '-'}</div></div>`;
        if (profile) {
            html += `<div style="background:#eff6ff;padding:14px 16px;border-radius:10px;border:1px solid #bfdbfe;">
                <div style="font-size:11px;color:#3b82f6;margin-bottom:4px;">💰 마일리지</div>
                <div style="font-size:18px;font-weight:bold;color:#1d4ed8;" id="custMileageVal">${(profile.mileage || 0).toLocaleString()}원</div>
                <div style="display:flex;gap:4px;margin-top:8px;">
                    <input id="custMileageAmt" type="number" placeholder="금액" style="width:80px;border:1px solid #bfdbfe;border-radius:6px;padding:4px 6px;font-size:12px;">
                    <button onclick="adjustBalance('${userId}','mileage',1)" style="background:#2563eb;color:white;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">+ 지급</button>
                    <button onclick="adjustBalance('${userId}','mileage',-1)" style="background:#ef4444;color:white;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">- 차감</button>
                </div>
            </div>`;
            html += `<div style="background:#faf5ff;padding:14px 16px;border-radius:10px;border:1px solid #ddd6fe;">
                <div style="font-size:11px;color:#7c3aed;margin-bottom:4px;">🏦 예치금</div>
                <div style="font-size:18px;font-weight:bold;color:#6d28d9;" id="custDepositVal">${(profile.deposit || 0).toLocaleString()}원</div>
                <div style="display:flex;gap:4px;margin-top:8px;">
                    <input id="custDepositAmt" type="number" placeholder="금액" style="width:80px;border:1px solid #ddd6fe;border-radius:6px;padding:4px 6px;font-size:12px;">
                    <button onclick="adjustBalance('${userId}','deposit',1)" style="background:#7c3aed;color:white;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">+ 지급</button>
                    <button onclick="adjustBalance('${userId}','deposit',-1)" style="background:#ef4444;color:white;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">- 차감</button>
                </div>
            </div>`;
            html += `<div style="background:#f0fdf4;padding:14px 16px;border-radius:10px;border:1px solid #bbf7d0;"><div style="font-size:11px;color:#15803d;margin-bottom:4px;">📊 총 주문액</div><div style="font-size:18px;font-weight:bold;color:#166534;">${(profile.total_spend || 0).toLocaleString()}원</div></div>`;
            html += `<div style="background:#f8fafc;padding:14px 16px;border-radius:10px;border:1px solid #e2e8f0;"><div style="font-size:11px;color:#64748b;margin-bottom:4px;">📧 이메일</div><div style="font-size:13px;word-break:break-all;">${profile.email || '-'}</div></div>`;
        } else {
            html += `<div style="grid-column:1/3;background:#fffbeb;padding:14px 16px;border-radius:10px;border:1px solid #fde68a;"><span style="color:#92400e;font-size:13px;">⚠️ 비회원 주문 — 마일리지/예치금 정보 없음</span></div>`;
        }
        html += `</div>`;

        // 메모
        const memoVal = profile?.admin_memo || '';
        html += `<div style="margin-bottom:20px;">`;
        html += `<div style="font-size:13px;font-weight:bold;margin-bottom:6px;">📝 관리자 메모</div>`;
        if (profile) {
            html += `<div style="display:flex;gap:8px;"><textarea id="custMemoInput" style="flex:1;border:1px solid #e2e8f0;border-radius:8px;padding:10px;font-size:13px;min-height:60px;resize:vertical;">${memoVal}</textarea><button onclick="saveCustomerMemo('${userId}')" style="background:#4f46e5;color:white;border:none;border-radius:8px;padding:8px 16px;cursor:pointer;font-size:13px;white-space:nowrap;">저장</button></div>`;
        } else {
            html += `<div style="color:#94a3b8;font-size:13px;padding:10px;background:#f8fafc;border-radius:8px;">비회원은 메모를 저장할 수 없습니다.</div>`;
        }
        html += `</div>`;

        // 주문 내역
        html += `<div style="font-size:13px;font-weight:bold;margin-bottom:8px;">📦 주문 내역 (최근 30건)</div>`;
        if (orders && orders.length > 0) {
            html += `<table style="width:100%;border-collapse:collapse;font-size:12px;">`;
            html += `<thead><tr style="background:#f1f5f9;"><th style="padding:6px 8px;text-align:left;">날짜</th><th style="padding:6px 8px;text-align:center;">주문번호</th><th style="padding:6px 8px;text-align:left;">주문내역</th><th style="padding:6px 8px;text-align:right;">금액</th><th style="padding:6px 8px;text-align:center;">상태</th></tr></thead><tbody>`;
            orders.forEach(o => {
                const d = new Date(o.created_at);
                const dt = `${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()}`;
                const items = typeof o.items === 'string' ? JSON.parse(o.items || '[]') : (o.items || []);
                const itemStr = items.map(i => i.productName || '상품').join(', ');
                const stColor = o.status.includes('취소') ? '#ef4444' : o.status.includes('완료') ? '#15803d' : '#334155';
                html += `<tr style="border-bottom:1px solid #f1f5f9;"><td style="padding:6px 8px;">${dt}</td><td style="padding:6px 8px;text-align:center;font-size:11px;color:#64748b;">${o.id}</td><td style="padding:6px 8px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${itemStr}">${itemStr}</td><td style="padding:6px 8px;text-align:right;font-weight:bold;">${(o.total_amount||0).toLocaleString()}</td><td style="padding:6px 8px;text-align:center;color:${stColor};font-weight:bold;">${o.status}</td></tr>`;
            });
            html += `</tbody></table>`;
        } else {
            html += `<div style="text-align:center;padding:20px;color:#94a3b8;">주문 내역이 없습니다.</div>`;
        }

        body.innerHTML = html;
    } catch (err) {
        console.error('Customer info error:', err);
        body.innerHTML = `<div style="text-align:center;padding:20px;color:#ef4444;">오류: ${err.message}</div>`;
    }
};

window.saveCustomerMemo = async function(userId) {
    const memo = document.getElementById('custMemoInput').value;
    try {
        await sb.from('profiles').update({ admin_memo: memo }).eq('id', userId);
        alert('✅ 메모가 저장되었습니다.');
    } catch (err) {
        alert('저장 실패: ' + err.message);
    }
};

window.adjustBalance = async function(userId, field, direction) {
    const inputId = field === 'mileage' ? 'custMileageAmt' : 'custDepositAmt';
    const displayId = field === 'mileage' ? 'custMileageVal' : 'custDepositVal';
    const label = field === 'mileage' ? '마일리지' : '예치금';
    const amt = parseInt(document.getElementById(inputId).value);
    if (!amt || amt <= 0) { alert('금액을 입력해주세요.'); return; }

    const change = amt * direction;
    const action = direction > 0 ? '지급' : '차감';
    if (!confirm(`${label} ${amt.toLocaleString()}원을 ${action}하시겠습니까?`)) return;

    try {
        const { data: pf } = await sb.from('profiles').select(field).eq('id', userId).single();
        const current = pf[field] || 0;
        const newVal = current + change;
        if (newVal < 0) { alert(`${label}이 부족합니다. (현재: ${current.toLocaleString()}원)`); return; }

        await sb.from('profiles').update({ [field]: newVal }).eq('id', userId);

        // 트랜잭션 로그 기록
        await sb.from('transactions').insert({
            user_id: userId,
            type: `admin_${field}_${direction > 0 ? 'add' : 'deduct'}`,
            amount: change,
            description: `관리자 ${action}: ${amt.toLocaleString()}원`
        });

        document.getElementById(displayId).textContent = newVal.toLocaleString() + '원';
        document.getElementById(inputId).value = '';
        alert(`✅ ${label} ${amt.toLocaleString()}원 ${action} 완료 (잔액: ${newVal.toLocaleString()}원)`);
    } catch (err) {
        console.error('Balance adjust error:', err);
        alert('처리 실패: ' + err.message);
    }
};

// ============================================================
// ★ 제작사진 업로드 & 문의 답변 (주문 현황 트래커용)
// ============================================================

window.openProductionPhotoUpload = async function(orderId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = async () => {
        const files = Array.from(input.files).slice(0, 3);
        if (!files.length) return;
        showLoading(true);
        try {
            const urls = [];
            for (const f of files) {
                const ext = f.name.split('.').pop();
                const path = `production_photos/${orderId}_${Date.now()}_${Math.random().toString(36).substr(2,4)}.${ext}`;
                const { error: upErr } = await sb.storage.from('orders').upload(path, f, { upsert: true });
                if (upErr) { console.error(upErr); continue; }
                const { data: urlData } = sb.storage.from('orders').getPublicUrl(path);
                if (urlData) urls.push(urlData.publicUrl);
            }
            if (urls.length) {
                // 기존 사진에 추가
                const { data: order } = await sb.from('orders').select('production_photos').eq('id', orderId).maybeSingle();
                const existing = (order && order.production_photos) || [];
                const allPhotos = [...existing, ...urls].slice(0, 6); // 최대 6장
                await sb.from('orders').update({ production_photos: allPhotos }).eq('id', orderId);
                alert(`✅ ${urls.length}장 업로드 완료`);
                loadOrders();
            }
        } catch(e) { console.error(e); alert('업로드 실패: ' + e.message); }
        showLoading(false);
    };
    input.click();
};

window.openAdminInquiryPanel = async function(orderId) {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;padding:20px;';
    ov.addEventListener('click', e => { if(e.target === ov) ov.remove(); });

    const wrap = document.createElement('div');
    wrap.style.cssText = 'background:#fff;border-radius:16px;max-width:500px;width:100%;max-height:85vh;overflow-y:auto;padding:24px;position:relative;';
    ov.appendChild(wrap);
    document.body.appendChild(ov);

    // 주문 정보 로드
    const { data: order } = await sb.from('orders').select('id, manager_name, status, production_photos').eq('id', orderId).maybeSingle();
    const { data: inquiries } = await sb.from('order_inquiries').select('*').eq('order_id', orderId).order('created_at', { ascending: true });
    const photos = (order && order.production_photos) || [];

    wrap.innerHTML = `
        <button onclick="this.closest('div[style*=inset]').remove()" style="position:absolute;top:12px;right:12px;border:none;background:none;font-size:20px;cursor:pointer;color:#94a3b8;">✕</button>
        <div style="font-size:16px;font-weight:900;margin-bottom:16px;">📋 주문 #${orderId} - ${order ? order.manager_name : ''}</div>

        <div style="margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:#64748b;margin-bottom:6px;">📷 제작사진 (${photos.length}/6)</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                ${photos.map((u,i) => `<div style="position:relative;"><img src="${u}" style="width:80px;height:80px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;">
                    <button onclick="window.deleteProductionPhoto(${orderId},${i})" style="position:absolute;top:-4px;right:-4px;width:18px;height:18px;border-radius:50%;background:#ef4444;color:#fff;border:none;font-size:10px;cursor:pointer;line-height:1;">✕</button></div>`).join('')}
            </div>
            <button onclick="window.openProductionPhotoUpload(${orderId}); this.closest('div[style*=inset]').remove();" style="padding:6px 14px;background:#3b82f6;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">📷 사진 추가</button>
        </div>

        <div style="border-top:1px solid #e2e8f0;padding-top:16px;">
            <div style="font-size:13px;font-weight:800;margin-bottom:10px;">💬 문의 / 답변</div>
            <div style="max-height:250px;overflow-y:auto;margin-bottom:12px;">
                ${(!inquiries || !inquiries.length) ? '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:10px;">문의 내역 없음</div>' : inquiries.map(inq => `
                    <div style="margin-bottom:8px;padding:8px 10px;border-radius:8px;background:${inq.is_admin ? '#ede9fe' : '#f0f9ff'};font-size:12px;">
                        <div style="font-weight:700;color:${inq.is_admin ? '#7c3aed' : '#0369a1'};margin-bottom:2px;">${inq.is_admin ? '👨‍💼 관리자' : '👤 고객'}</div>
                        <div style="color:#334155;">${inq.message}</div>
                        <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${new Date(inq.created_at).toLocaleString('ko')}</div>
                    </div>
                `).join('')}
            </div>
            <div style="display:flex;gap:8px;">
                <input type="text" id="adminReplyInput_${orderId}" placeholder="관리자 답변 입력" style="flex:1;padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:12px;outline:none;" onkeydown="if(event.key==='Enter') window.submitAdminReply(${orderId})">
                <button onclick="window.submitAdminReply(${orderId})" style="padding:8px 16px;background:#7c3aed;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">답변</button>
            </div>
        </div>
    `;
};

window.submitAdminReply = async function(orderId) {
    const input = document.getElementById('adminReplyInput_' + orderId);
    const msg = input ? input.value.trim() : '';
    if (!msg) return;
    await sb.from('order_inquiries').insert({ order_id: orderId, message: msg, is_admin: true });
    input.value = '';
    // 팝업 새로고침
    document.querySelector('div[style*="inset:0"]')?.remove();
    window.openAdminInquiryPanel(orderId);
};

window.deleteProductionPhoto = async function(orderId, photoIndex) {
    if (!confirm('이 사진을 삭제하시겠습니까?')) return;
    const { data: order } = await sb.from('orders').select('production_photos').eq('id', orderId).maybeSingle();
    const photos = (order && order.production_photos) || [];
    photos.splice(photoIndex, 1);
    await sb.from('orders').update({ production_photos: photos }).eq('id', orderId);
    document.querySelector('div[style*="inset:0"]')?.remove();
    window.openAdminInquiryPanel(orderId);
};

// ============================================================================
// [Phase 2] 배송 자동 스케줄링 (팀 재배정)
// 규칙:
//   - 1팀 (서울팀) 기본. 비지방 주문 ≤ 8건 → 1팀 전부 처리
//   - 9~16건 → 2팀 (서울팀 + 화성팀 또는 북부팀)
//   - 17+ → 3팀 모두 동원
//   - 지방설치 주문은 해당 팀을 하루 종일 점유 (다른 주문 받지 못함)
//   - 팀 선정 가중치: 주소 기반 초기 배정(assigned_team) 우선 존중
// ============================================================================

const TEAM_IDS = ['seoul', 'hwaseong', 'north'];
const TEAM_DAILY_CAPACITY = 8;   // legacy (건수)
const TEAM_DAILY_HOURS = 8;      // 하루 가용 작업시간 (시간 기반)
// 주문별 예상 소요시간 (100만원당 1시간, 이동포함, 최소 1시간)
const _orderHours = (o) => Math.max(1, Math.ceil((o.total_amount || 0) / 1000000));

// 하루치 재배정: dateStr = 'YYYY-MM-DD'
window.rebalanceDeliveryTeams = async function(dateStr) {
    const _sb = window.sb || (typeof sb !== 'undefined' ? sb : null);
    if (!_sb || !dateStr) return { ok:false, error:'no sb or date' };
    const msg = (m) => { if (window.showToast) window.showToast(m, 'info'); else console.log(m); };

    // 1) 당일 팀 업무 대상 주문만 (배송기간 or 설치시간이 있는 건 — 팀 섹션 기준과 동일)
    const { data: orders, error } = await _sb.from('orders')
        .select('id, address, total_amount, delivery_period, installation_time, is_province_install, assigned_team, status')
        .eq('delivery_target_date', dateStr)
        .not('status', 'in', '(취소,주문취소,취소됨,삭제됨,임시작성,결제대기,관리자차단)');
    if (error) { console.error('[rebalance]', error); return { ok:false, error }; }
    const teamEligible = (orders || []).filter(o => o.delivery_period || o.installation_time || o.is_province_install);
    if (teamEligible.length === 0) {
        msg(`${dateStr}: 팀 배정 대상 주문 없음`);
        return { ok:true, changed:0, total:0 };
    }

    // 2) 지방설치 판정은 **is_province_install 플래그만** 신뢰 (주문 시 고객이 명시 선택한 건)
    //    주소 기반 자동 감지는 오판 위험 (수원·화성 등은 경기도) — 제거
    //    잘못 설정된 플래그는 수도권 주소일 경우 자동 해제
    const METRO_RE = /서울|경기|인천|수원|성남|고양|용인|부천|안산|안양|화성|광명|군포|하남|과천|시흥|파주|김포|평택|의정부|양주|포천|남양주|구리|오산|이천|여주|광주시|안성|동두천/;
    const _isMetroAddr = (addr) => METRO_RE.test(String(addr||'').replace(/\s+/g,''));
    const _unsetProvince = [];
    teamEligible.forEach(o => {
        if (o.is_province_install && _isMetroAddr(o.address)) {
            _unsetProvince.push(o.id);
            o.is_province_install = false;
        }
    });
    if (_unsetProvince.length > 0) {
        await Promise.all(_unsetProvince.map(id =>
            _sb.from('orders').update({ is_province_install: false }).eq('id', id)
        ));
    }

    // 3) 지방설치 주문은 독점 팀 배정 — 첫 번째 지방 건이 team1 독점, 두 번째면 team2 독점 ...
    const provinceOrders = teamEligible.filter(o => o.is_province_install);
    const regularOrders  = teamEligible.filter(o => !o.is_province_install);
    const provinceByTeam = { seoul:[], hwaseong:[], north:[] };
    const lockedTeams = new Set();
    // 지방 건을 team1, team2, team3 순으로 독점 배정
    const TEAM_SEQ = ['seoul', 'hwaseong', 'north'];
    provinceOrders.forEach((o, i) => {
        const t = TEAM_SEQ[Math.min(i, TEAM_SEQ.length - 1)];
        provinceByTeam[t].push(o);
        lockedTeams.add(t);
    });

    // 4) 사용 가능 팀 리스트 (우선순위: 김팀장(seoul) → 서부장(hwaseong) → 3팀(north))
    //    항상 모든 가용 팀을 활성화 — 순차 채움이 자연스럽게 뒤 팀을 쉬게 함
    const activeTeams = TEAM_IDS.filter(t => !lockedTeams.has(t));

    // 5) 주문 분배: 1팀 8시간 꽉 차야 2팀, 2팀 꽉 차야 3팀 (엄격한 순차 채움)
    const teamBuckets = {};
    const teamHoursUsed = {};
    activeTeams.forEach(t => { teamBuckets[t] = []; teamHoursUsed[t] = 0; });
    const totalHours = regularOrders.reduce((acc, o) => acc + _orderHours(o), 0);

    // 큰 건 먼저 배치 (bin packing 개선) → 팀 1이 최대한 꽉 차도록
    const sortedOrders = regularOrders.slice().sort((a, b) => _orderHours(b) - _orderHours(a));

    sortedOrders.forEach(o => {
        const h = _orderHours(o);
        // 첫 팀부터 순차 — 팀1 8시간 내 맞으면 팀1, 아니면 팀2, 아니면 팀3
        for (const t of activeTeams) {
            if (teamHoursUsed[t] + h <= TEAM_DAILY_HOURS) {
                teamBuckets[t].push(o);
                teamHoursUsed[t] += h;
                return;
            }
        }
        // 모든 팀이 8시간 초과 — 남는 시간이 가장 많은 팀에 강제 배정
        let best = activeTeams[0];
        activeTeams.forEach(t => { if (teamHoursUsed[t] < teamHoursUsed[best]) best = t; });
        teamBuckets[best].push(o);
        teamHoursUsed[best] += h;
    });

    // 7) DB 업데이트 (변경된 건만) — regular + province 모두 포함
    const updates = [];
    Object.keys(teamBuckets).forEach(t => {
        teamBuckets[t].forEach(o => {
            if (o.assigned_team !== t) updates.push({ id: o.id, assigned_team: t });
        });
    });
    Object.keys(provinceByTeam).forEach(t => {
        provinceByTeam[t].forEach(o => {
            if (o.assigned_team !== t) updates.push({ id: o.id, assigned_team: t });
        });
    });

    // 수동 정렬 초기화 (팀 구성이 바뀌었으므로 기본 오전→오후→야간 순서 적용)
    try { localStorage.removeItem(`adminTeamOrder_${dateStr}`); } catch(e) {}

    if (updates.length === 0) {
        msg(`${dateStr}: 재배정 변경 없음 (${totalHours}h / ${activeTeams.length}팀)`);
        return { ok:true, changed:0, total:regularOrders.length, teams:activeTeams.length };
    }

    // 배치 업데이트 (병렬)
    const results = await Promise.all(updates.map(u =>
        _sb.from('orders').update({ assigned_team: u.assigned_team }).eq('id', u.id)
    ));
    const errCount = results.filter(r => r.error).length;
    msg(`${dateStr}: ${updates.length}건 재배정 완료 (${activeTeams.length}팀, 총 ${totalHours}h + 지방 ${teamEligible.length-regularOrders.length}건)${errCount?`, 실패 ${errCount}`:''}`);
    return { ok:true, changed:updates.length, total:regularOrders.length, teams:activeTeams.length, errors:errCount };
};

// 여러 날짜 일괄 재배정 (다가오는 7일)
window.rebalanceUpcomingWeek = async function() {
    const today = new Date();
    const dates = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(today.getTime() + i*86400000);
        dates.push(d.toISOString().split('T')[0]);
    }
    let totalChanged = 0;
    for (const d of dates) {
        const r = await window.rebalanceDeliveryTeams(d);
        if (r && r.changed) totalChanged += r.changed;
    }
    if (window.showToast) window.showToast(`7일치 재배정 완료 (총 ${totalChanged}건 변경)`, 'success');
};

// 관리자: 주문을 다른 팀으로 이동 (DB assigned_team 업데이트)
window.adminTransferTeam = async function(dateStr, orderId, toTeam) {
    const _sb = window.sb || (typeof sb !== 'undefined' ? sb : null);
    if (!_sb || !orderId || !toTeam) return;
    const teamLabels = { seoul:'🔵 김팀장 (1팀)', hwaseong:'🟡 서부장 (2팀)', north:'🟣 3팀' };
    if (!confirm(`이 주문을 ${teamLabels[toTeam] || toTeam}(으)로 이동하시겠습니까?`)) return;
    const { error } = await _sb.from('orders').update({ assigned_team: toTeam }).eq('id', orderId);
    if (error) {
        console.error('[transferTeam]', error);
        if (window.showToast) window.showToast('팀 이동 실패: '+(error.message||''), 'error');
        return;
    }
    if (window.showToast) window.showToast(`${teamLabels[toTeam]}(으)로 이동 완료`, 'success');
    if (window.openAdminSlotModal) window.openAdminSlotModal(dateStr);
};

// [Phase 2] 관리자 팀별 주문 순서 이동 (localStorage 기반, 팀/날짜별 저장)
window.adminMoveTeamOrder = function(dateStr, teamKey, orderId, direction) {
    if (!dateStr || !teamKey || !orderId || !direction) return;
    const key = `adminTeamOrder_${dateStr}`;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch(e) {}
    // 현재 화면의 팀 순서를 가져와서 로컬스토리지 초기화 (첫 이동 시)
    if (!saved[teamKey] || !Array.isArray(saved[teamKey])) {
        // 현재 DOM에서 팀 내 주문 순서 추출
        const modal = document.getElementById('adminSlotModal');
        if (!modal) return;
        const teamSection = modal.querySelector(`[data-team-section="${teamKey}"]`);
        // fallback: 모든 버튼 data-order-id 수집
        const buttons = modal.querySelectorAll(`button[onclick*="adminMoveTeamOrder('${dateStr}','${teamKey}'"]`);
        const idSet = new Set();
        buttons.forEach(b => {
            const m = (b.getAttribute('onclick') || '').match(/'([0-9a-f-]+)',-?\d+\)/i);
            if (m) idSet.add(m[1]);
        });
        saved[teamKey] = [...idSet];
    }
    const arr = saved[teamKey];
    const idx = arr.indexOf(String(orderId));
    if (idx === -1) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= arr.length) return;
    // swap
    [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
    saved[teamKey] = arr;
    localStorage.setItem(key, JSON.stringify(saved));
    // 모달 새로 렌더
    if (window.openAdminSlotModal) window.openAdminSlotModal(dateStr);
};
