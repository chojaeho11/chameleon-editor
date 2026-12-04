import { canvas } from "./canvas-core.js?v=435";
import { ADDON_DB as _IMPORTED_ADDON_DB, currentUser, sb } from "./config.js?v=444";
import { pageDataList, currentPageIndex } from "./canvas-pages.js?v=435"; // 페이지 인덱스 가져오기
import { FONT_URLS, FONT_ALIASES } from "./fonts.js?v=294";

// 2026-06-11: config.js 가 파일별로 ?v= 가 달라 모듈 인스턴스가 분리됨 (export.js?v=446 / index.html?v=439 등).
//   index.html 만 initConfig() 를 실행해 ADDON_DB 를 채우고 window.ADDON_DB 에 노출.
//   export.js 가 import 한 ADDON_DB 는 빈 객체로 남아 견적서에서 b0001 등 addon 가격 누락.
//   getter 로 항상 window.ADDON_DB 를 우선 사용.
const ADDON_DB = new Proxy({}, {
    get(_, key) {
        const live = (typeof window !== 'undefined' && window.ADDON_DB) ? window.ADDON_DB : _IMPORTED_ADDON_DB;
        return live ? live[key] : undefined;
    },
    has(_, key) {
        const live = (typeof window !== 'undefined' && window.ADDON_DB) ? window.ADDON_DB : _IMPORTED_ADDON_DB;
        return live ? (key in live) : false;
    }
});

// [안전장치] 언어별 기본 폰트 URL 설정
const FONT_CONFIG = {
    kr: {
        url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf",
        name: "NanumGothic"
    },
    // export.js 수정 (일본어 폰트 주소 변경)
jp: {
    // 수파베이스 대신 빠르고 제한 없는 구글 폰트 CDN 주소 사용
    url: "https://fonts.gstatic.com/s/notosansjp/v56/-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFBEj75s.ttf",
    name: "NotoSansJP"
},
    us: {
        url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf",
        name: "NanumGothic"
    },
    cn: {
        url: "https://fonts.gstatic.com/s/notosanssc/v40/k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYw.ttf",
        name: "NotoSansSC"
    },
    ar: {
        url: "https://fonts.gstatic.com/s/notosansarabic/v33/nwpxtLGrOAZMl5nJ_wfgRg3DrWFZWsnVBJ_sS6tlqHHFlhQ5l3sQWIHPqzCfyGyvuw.ttf",
        name: "NotoSansArabic"
    },
    es: {
        url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
        name: "Inter"
    },
    de: {
        url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
        name: "Inter"
    },
    fr: {
        url: "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
        name: "Inter"
    }
};

// 현재 URL/도메인에서 언어 설정 가져오기
const urlParams = new URLSearchParams(window.location.search);
let _exportLang = urlParams.get('lang');
if (!_exportLang) {
    const _eh = window.location.hostname;
    // 2026-05-22: cotton-printer.com(JP 패브릭)·cotton-print.com(KR 패브릭) 도메인은 hostname 으로
    //   언어가 안 잡혀 견적서가 항상 KRW 로 나오던 문제. window.__CD_LANG 를 우선 사용.
    if (window.__CD_LANG) _exportLang = (window.__CD_LANG === 'ko' ? 'kr' : window.__CD_LANG);
    else if (_eh.includes('cafe0101.com') || _eh.includes('cotton-printer.com')) _exportLang = 'ja';
    else if (_eh.includes('cafe3355.com') || _eh.includes('chameleon.design')) _exportLang = 'us';
    else _exportLang = 'kr';
}
const CURRENT_LANG_CODE = _exportLang.toLowerCase();
const _fontKey = { 'ja': 'jp', 'jp': 'jp', 'en': 'us', 'us': 'us', 'kr': 'kr', 'zh': 'cn', 'cn': 'cn', 'ar': 'ar', 'es': 'es', 'de': 'de', 'fr': 'fr' }[CURRENT_LANG_CODE] || 'kr';
const TARGET_FONT = FONT_CONFIG[_fontKey] || FONT_CONFIG['kr'];

const BASE_FONT_NAME = TARGET_FONT.name;

// [신규] PDF 내부 고정 텍스트 다국어 정의
const PDF_LABELS = {
    kr: {
        quote_title: "견 적 서",
        receipt_title: "영 수 증",
        statement_title: "거 래 명 세 서",
        ordersheet_title: "작 업 지 시 서",
        recipient: "[ 수신자 ]",
        name: "성   명 :",
        phone: "연 락 처 :",
        address: "주   소 :",
        provider_labels: ["등록번호", "상      호", "대      표", "주      소", "업      태", "연 락 처"],
        provider_values: ["470-81-02808", "(주)카멜레온프린팅", "조재호", "경기 화성시 우정읍 한말길 72-2", "제조업 / 서비스업", "031-366-1984"],
        headers: ["No", "품목명", "규격/옵션", "수량", "단가", "금액"],
        supply_price: "공급가액 :",
        vat: "부 가 세 :",
        discount: "할인금액 :",
        mileage: "마일리지 :",
        total_amount: "합계금액 (VAT포함)",
        footer_claim: "위와 같이 청구(영수)합니다.",
        staff_make: "제 작 담 당",
        staff_check: "검 수 / 출 고",
        staff_ship: "배 송 담 당",
        payment_card: "신용카드로 결제되었습니다.",
        payment_bank: "계좌이체로 결제되었습니다.",
        payment_deposit: "예치금으로 결제되었습니다.",
        opt_default: "기본 사양",
        opt_add: "추가 옵션",
        ordersheet_order_no: "주 문 번 호",
        ordersheet_date: "접 수 일 자",
        ordersheet_customer: "주   문   자",
        ordersheet_phone: "연   락   처",
        ordersheet_address: "배 송 주 소",
        ordersheet_request: "요 청 사 항",
        ordersheet_none: "없음",
        ordersheet_unspecified: "미지정",
        ordersheet_delivery_date: "배송 희망일",
        ordersheet_prod_spec: "제 작 사 양",
        ordersheet_qty_unit: "개",
        ordersheet_qty_label: "수량",
        ordersheet_design_preview: "디자인 시안 확인",
        ordersheet_no_image: "이미지 없음 (파일 별도 확인)",
        ordersheet_page_label: "Page",
        ordersheet_size: "사이즈"
    },
    ja: {
        quote_title: "御 見 積 書",
        receipt_title: "領 収 書",
        statement_title: "納 品 書",
        ordersheet_title: "発 注 書",
        recipient: "[ ご依頼主 ]",
        name: "氏   名 :",
        phone: "連絡先 :",
        address: "住   所 :",
        provider_labels: ["法人番号", "商      号", "代      表", "住      所", "業      態", "連絡先"],
        provider_values: ["0111-01-111908", "Chameleon printing 株式会社", "洪 志沄", "〒270-0023 千葉県松戸市八ヶ崎七丁目32番地11 3階", "製造業 / サービス業", "+82-31-366-1984"],
        headers: ["No", "品名", "仕様/オプション", "数量", "単価", "金額"],
        supply_price: "税抜金額 :",
        vat: "消費税 :",
        discount: "割引金額 :",
        mileage: "ポイント使用 :",
        total_amount: "合計金額 (税込)",
        footer_claim: "上記の通り、相違なく領収いたしました。",
        staff_make: "制作担当",
        staff_check: "検品/出荷",
        staff_ship: "配送担当",
        payment_card: "クレジットカード決済完了",
        payment_bank: "銀行振込完了",
        payment_deposit: "預り金決済完了",
        opt_default: "基本仕様",
        opt_add: "追加オプション",
        ordersheet_order_no: "注文番号",
        ordersheet_date: "受付日",
        ordersheet_customer: "注文者",
        ordersheet_phone: "連絡先",
        ordersheet_address: "配送先住所",
        ordersheet_request: "備考・要望",
        ordersheet_none: "なし",
        ordersheet_unspecified: "未指定",
        ordersheet_delivery_date: "配送希望日",
        ordersheet_prod_spec: "製作仕様",
        ordersheet_qty_unit: "個",
        ordersheet_qty_label: "数量",
        ordersheet_design_preview: "デザインプレビュー",
        ordersheet_no_image: "画像なし（ファイルを別途ご確認ください）",
        ordersheet_page_label: "Page",
        ordersheet_size: "サイズ"
    },
    us: {
        quote_title: "QUOTATION",
        receipt_title: "RECEIPT",
        statement_title: "INVOICE",
        ordersheet_title: "WORK ORDER",
        recipient: "[ Customer ]",
        name: "Name :",
        phone: "Phone :",
        address: "Addr :",
        provider_labels: ["EIN", "Company", "Owner", "Address", "Type", "Contact"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "Manufacturing / Services", "+82-31-366-1984"],
        headers: ["No", "Item", "Spec/Option", "Qty", "Price", "Amount"],
        supply_price: "Subtotal :",
        vat: "Sales Tax :",
        discount: "Discount :",
        mileage: "Points Used :",
        total_amount: "Grand Total",
        footer_claim: "Authorized Signature",
        staff_make: "Production",
        staff_check: "Inspection",
        staff_ship: "Shipping",
        payment_card: "Paid by Credit Card",
        payment_bank: "Paid by Bank Transfer",
        payment_deposit: "Paid by Deposit",
        opt_default: "Basic Spec",
        opt_add: "Add-ons",
        ordersheet_order_no: "Order No.",
        ordersheet_date: "Date",
        ordersheet_customer: "Customer",
        ordersheet_phone: "Phone",
        ordersheet_address: "Ship To",
        ordersheet_request: "Notes",
        ordersheet_none: "None",
        ordersheet_unspecified: "TBD",
        ordersheet_delivery_date: "Requested Delivery",
        ordersheet_prod_spec: "SPECIFICATIONS",
        ordersheet_qty_unit: "pcs",
        ordersheet_qty_label: "Qty",
        ordersheet_design_preview: "Design Preview",
        ordersheet_no_image: "No image (see attached file)",
        ordersheet_page_label: "Page",
        ordersheet_size: "Size"
    },
    zh: {
        quote_title: "报 价 单",
        receipt_title: "收 据",
        statement_title: "交 易 明 细",
        ordersheet_title: "工 作 指 示 单",
        recipient: "[ 收件人 ]",
        name: "姓   名 :",
        phone: "联系方式 :",
        address: "地   址 :",
        provider_labels: ["统一社会信用代码", "公司名称", "代表人", "地   址", "行   业", "联系方式"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "制造业 / 服务业", "+82-31-366-1984"],
        headers: ["No", "品名", "规格/选项", "数量", "单价", "金额"],
        supply_price: "供应价 :",
        vat: "增值税 :",
        discount: "折扣金额 :",
        mileage: "积分使用 :",
        total_amount: "合计金额 (含税)",
        footer_claim: "以上内容确认无误。",
        staff_make: "制作负责",
        staff_check: "检验/出库",
        staff_ship: "配送负责",
        payment_card: "信用卡支付完成",
        payment_bank: "银行转账支付完成",
        payment_deposit: "预存款支付完成",
        opt_default: "基本规格",
        opt_add: "附加选项",
        ordersheet_order_no: "订 单 号",
        ordersheet_date: "接 收 日",
        ordersheet_customer: "下 单 人",
        ordersheet_phone: "联系方式",
        ordersheet_address: "配送地址",
        ordersheet_request: "备注要求",
        ordersheet_none: "无",
        ordersheet_unspecified: "未指定",
        ordersheet_delivery_date: "期望配送日",
        ordersheet_prod_spec: "制 作 规 格",
        ordersheet_qty_unit: "个",
        ordersheet_qty_label: "数量",
        ordersheet_design_preview: "设计预览",
        ordersheet_no_image: "无图片（请另行确认文件）",
        ordersheet_page_label: "Page",
        ordersheet_size: "尺寸"
    },
    ar: {
        quote_title: "عرض سعر",
        receipt_title: "إيصال",
        statement_title: "كشف حساب",
        ordersheet_title: "أمر عمل",
        recipient: "[ المستلم ]",
        name: "الاسم :",
        phone: "الهاتف :",
        address: "العنوان :",
        provider_labels: ["رقم التسجيل", "الشركة", "المدير", "العنوان", "النشاط", "الاتصال"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "Manufacturing / Services", "+82-31-366-1984"],
        headers: ["رقم", "الصنف", "المواصفات", "الكمية", "السعر", "المبلغ"],
        supply_price: "المبلغ قبل الضريبة :",
        vat: "ضريبة القيمة المضافة :",
        discount: "الخصم :",
        mileage: "النقاط المستخدمة :",
        total_amount: "المبلغ الإجمالي",
        footer_claim: "التوقيع المعتمد",
        staff_make: "الإنتاج",
        staff_check: "الفحص",
        staff_ship: "الشحن",
        payment_card: "تم الدفع ببطاقة الائتمان",
        payment_bank: "تم الدفع بالتحويل البنكي",
        payment_deposit: "تم الدفع من الرصيد",
        opt_default: "المواصفات الأساسية",
        opt_add: "خيارات إضافية",
        ordersheet_order_no: "رقم الطلب",
        ordersheet_date: "التاريخ",
        ordersheet_customer: "العميل",
        ordersheet_phone: "الهاتف",
        ordersheet_address: "عنوان الشحن",
        ordersheet_request: "ملاحظات",
        ordersheet_none: "لا يوجد",
        ordersheet_unspecified: "غير محدد",
        ordersheet_delivery_date: "تاريخ التسليم المطلوب",
        ordersheet_prod_spec: "مواصفات التصنيع",
        ordersheet_qty_unit: "قطعة",
        ordersheet_qty_label: "الكمية",
        ordersheet_design_preview: "معاينة التصميم",
        ordersheet_no_image: "لا توجد صورة (راجع الملف المرفق)",
        ordersheet_page_label: "Page",
        ordersheet_size: "الحجم"
    },
    es: {
        quote_title: "PRESUPUESTO",
        receipt_title: "RECIBO",
        statement_title: "FACTURA",
        ordersheet_title: "ORDEN DE TRABAJO",
        recipient: "[ Cliente ]",
        name: "Nombre :",
        phone: "Teléfono :",
        address: "Dirección :",
        provider_labels: ["Nº Registro", "Empresa", "Director", "Dirección", "Sector", "Contacto"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "Fabricación / Servicios", "+82-31-366-1984"],
        headers: ["Nº", "Artículo", "Especificación", "Cant.", "Precio", "Importe"],
        supply_price: "Subtotal :",
        vat: "IVA :",
        discount: "Descuento :",
        mileage: "Puntos usados :",
        total_amount: "Total (IVA incluido)",
        footer_claim: "Firma autorizada",
        staff_make: "Producción",
        staff_check: "Inspección",
        staff_ship: "Envío",
        payment_card: "Pagado con tarjeta de crédito",
        payment_bank: "Pagado por transferencia bancaria",
        payment_deposit: "Pagado con depósito",
        opt_default: "Especificación básica",
        opt_add: "Opciones adicionales",
        ordersheet_order_no: "Nº de pedido",
        ordersheet_date: "Fecha",
        ordersheet_customer: "Cliente",
        ordersheet_phone: "Teléfono",
        ordersheet_address: "Dirección de envío",
        ordersheet_request: "Observaciones",
        ordersheet_none: "Ninguno",
        ordersheet_unspecified: "No especificado",
        ordersheet_delivery_date: "Fecha de entrega solicitada",
        ordersheet_prod_spec: "ESPECIFICACIONES",
        ordersheet_qty_unit: "uds",
        ordersheet_qty_label: "Cant.",
        ordersheet_design_preview: "Vista previa del diseño",
        ordersheet_no_image: "Sin imagen (ver archivo adjunto)",
        ordersheet_page_label: "Página",
        ordersheet_size: "Tamaño"
    },
    de: {
        quote_title: "KOSTENVORANSCHLAG",
        receipt_title: "QUITTUNG",
        statement_title: "RECHNUNG",
        ordersheet_title: "ARBEITSAUFTRAG",
        recipient: "[ Kunde ]",
        name: "Name :",
        phone: "Telefon :",
        address: "Adresse :",
        provider_labels: ["Reg.-Nr.", "Firma", "Geschäftsführer", "Adresse", "Branche", "Kontakt"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "Herstellung / Dienstleistungen", "+82-31-366-1984"],
        headers: ["Nr.", "Artikel", "Spezifikation", "Menge", "Preis", "Betrag"],
        supply_price: "Nettobetrag :",
        vat: "MwSt. :",
        discount: "Rabatt :",
        mileage: "Verwendete Punkte :",
        total_amount: "Gesamtbetrag (inkl. MwSt.)",
        footer_claim: "Autorisierte Unterschrift",
        staff_make: "Produktion",
        staff_check: "Prüfung",
        staff_ship: "Versand",
        payment_card: "Per Kreditkarte bezahlt",
        payment_bank: "Per Überweisung bezahlt",
        payment_deposit: "Per Guthaben bezahlt",
        opt_default: "Grundspezifikation",
        opt_add: "Zusätzliche Optionen",
        ordersheet_order_no: "Bestellnummer",
        ordersheet_date: "Datum",
        ordersheet_customer: "Kunde",
        ordersheet_phone: "Telefon",
        ordersheet_address: "Lieferadresse",
        ordersheet_request: "Anmerkungen",
        ordersheet_none: "Keine",
        ordersheet_unspecified: "Nicht angegeben",
        ordersheet_delivery_date: "Gewünschtes Lieferdatum",
        ordersheet_prod_spec: "FERTIGUNGSSPEZIFIKATIONEN",
        ordersheet_qty_unit: "Stk.",
        ordersheet_qty_label: "Menge",
        ordersheet_design_preview: "Designvorschau",
        ordersheet_no_image: "Kein Bild (siehe Anhang)",
        ordersheet_page_label: "Seite",
        ordersheet_size: "Größe"
    },
    fr: {
        quote_title: "DEVIS",
        receipt_title: "REÇU",
        statement_title: "FACTURE",
        ordersheet_title: "ORDRE DE FABRICATION",
        recipient: "[ Client ]",
        name: "Nom :",
        phone: "Téléphone :",
        address: "Adresse :",
        provider_labels: ["N° Registre", "Société", "Directeur", "Adresse", "Secteur", "Contact"],
        provider_values: ["88-4057291", "Chameleon Printing Inc.", "Ji-Woon Hong", "3F, 32-11 Yakkasaki 7-chome, Matsudo-shi, Chiba 270-0023", "Fabrication / Services", "+82-31-366-1984"],
        headers: ["N°", "Article", "Spécification", "Qté", "Prix", "Montant"],
        supply_price: "Montant HT :",
        vat: "TVA :",
        discount: "Remise :",
        mileage: "Points utilisés :",
        total_amount: "Total TTC",
        footer_claim: "Signature autorisée",
        staff_make: "Production",
        staff_check: "Contrôle",
        staff_ship: "Expédition",
        payment_card: "Payé par carte bancaire",
        payment_bank: "Payé par virement bancaire",
        payment_deposit: "Payé par solde",
        opt_default: "Spécification de base",
        opt_add: "Options supplémentaires",
        ordersheet_order_no: "N° de commande",
        ordersheet_date: "Date",
        ordersheet_customer: "Client",
        ordersheet_phone: "Téléphone",
        ordersheet_address: "Adresse de livraison",
        ordersheet_request: "Remarques",
        ordersheet_none: "Aucun",
        ordersheet_unspecified: "Non spécifié",
        ordersheet_delivery_date: "Date de livraison souhaitée",
        ordersheet_prod_spec: "SPÉCIFICATIONS DE FABRICATION",
        ordersheet_qty_unit: "pcs",
        ordersheet_qty_label: "Qté",
        ordersheet_design_preview: "Aperçu du design",
        ordersheet_no_image: "Pas d'image (voir fichier joint)",
        ordersheet_page_label: "Page",
        ordersheet_size: "Taille"
    }
};

// 현재 언어 라벨 가져오기 (없으면 한국어)
const TEXT = PDF_LABELS[CURRENT_LANG_CODE] || PDF_LABELS['kr'];

// 직인 이미지
const STAMP_IMAGE_URL = "https://gdadmin.signmini.com/data/etc/stampImage";

// ==========================================================
// [1] 내보내기 버튼 초기화 (주문 시스템 방식 적용)
// ==========================================================
export function initExport() {
    // ★ 빠른 이미지 업로드 — bottom-dock 업로드 버튼. 이미지를 캔버스에 바로 추가 + 배경 잠금 위로 올림
    window.quickUploadImage = function(input) {
        if (!input || !input.files || !input.files[0]) return;
        const file = input.files[0];
        if (!file.type || !file.type.startsWith('image/')) {
            if (window.showToast) window.showToast('이미지 파일만 업로드 가능합니다.', 'warn');
            return;
        }
        if (typeof fabric === 'undefined' || !fabric.Image) {
            if (window.showToast) window.showToast('에디터가 아직 준비되지 않았습니다.', 'warn');
            return;
        }
        const cvs = window.canvas;
        if (!cvs) { if (window.showToast) window.showToast('캔버스를 찾을 수 없습니다.', 'error'); return; }

        const reader = new FileReader();
        reader.onload = (e) => {
            fabric.Image.fromURL(e.target.result, (img) => {
                if (!img) { if (window.showToast) window.showToast('이미지 로드 실패', 'error'); return; }
                const board = cvs.getObjects().find(o => o.isBoard);
                let cw, ch, cx, cy;
                if (board) {
                    cw = board.width * (board.scaleX || 1);
                    ch = board.height * (board.scaleY || 1);
                    cx = board.left + cw / 2;
                    cy = board.top + ch / 2;
                } else {
                    cw = cvs.width; ch = cvs.height; cx = cw/2; cy = ch/2;
                }
                // 보드의 60%에 맞춰 중앙 배치
                const maxW = cw * 0.6, maxH = ch * 0.6;
                const scale = Math.min(maxW / img.width, maxH / img.height, 1);
                img.set({
                    scaleX: scale, scaleY: scale,
                    originX: 'center', originY: 'center',
                    left: cx, top: cy,
                    selectable: true, hasControls: true, evented: true,
                });
                cvs.add(img);
                cvs.bringToFront(img);
                cvs.setActiveObject(img);
                cvs.requestRenderAll();
                if (typeof window.savePageState === 'function') window.savePageState();
                if (window.showToast) window.showToast('이미지가 추가되었습니다.', 'success');
            }, { crossOrigin: 'anonymous' });
        };
        reader.onerror = () => { if (window.showToast) window.showToast('파일을 읽을 수 없습니다.', 'error'); };
        reader.readAsDataURL(file);
    };

    // ★ 빠른 PNG 다운로드 (bottom-dock / 우클릭 메뉴 등에서 호출) — 기존 PNG 버튼과 동일 동작
    window.quickDownloadPng = function() {
        const btn = document.getElementById('btnPNG');
        if (btn && typeof btn.onclick === 'function') { btn.onclick(); return; }
        if (btn) { btn.click(); return; }
        if (window.showToast) window.showToast('다운로드 버튼을 찾을 수 없습니다.', 'warn');
    };

    // ★ 스포이드 — 선택된 도형/글씨의 fill을 브라우저 EyeDropper API로 선택한 색으로 변경
    window.activateEyedropper = async function() {
        const canvas = window.canvas;
        if (!canvas) return;
        const obj = canvas.getActiveObject();
        if (!obj) {
            if (window.showToast) window.showToast('먼저 도형이나 글씨를 선택해주세요.', 'warn');
            else alert('먼저 도형이나 글씨를 선택해주세요.');
            return;
        }
        if (typeof window.EyeDropper !== 'function') {
            alert('브라우저가 스포이드를 지원하지 않습니다. Chrome/Edge 95+ 를 사용해주세요.');
            return;
        }
        try {
            const picker = new window.EyeDropper();
            const result = await picker.open();
            const color = result && result.sRGBHex;
            if (!color) return;
            const t = obj.type || '';
            if (t.indexOf('text') !== -1 || t === 'i-text' || t === 'textbox') {
                obj.set('fill', color);
            } else if (t === 'group' && Array.isArray(obj._objects)) {
                obj._objects.forEach(o => { try { o.set('fill', color); } catch(e){} });
            } else {
                obj.set('fill', color);
            }
            canvas.requestRenderAll();
            if (typeof window.savePageState === 'function') window.savePageState();
            if (window.showToast) window.showToast(`색상 적용: ${color}`, 'success');
        } catch(e) {
            // 사용자 취소(esc) 등 — 무시
        }
    };

    // 1. SVG 다운로드
    const btnSVG = document.getElementById("btnDownloadSVG");
    if (btnSVG) {
        btnSVG.onclick = () => {
            const w = canvas.width; const h = canvas.height;
            const svgData = canvas.toSVG({ viewBox: { x: 0, y: 0, width: w, height: h }, width: w, height: h });
            downloadFile(URL.createObjectURL(new Blob([svgData], { type: "image/svg+xml" })), "design.svg");
        };
    }

    // 2. PNG 다운로드
    const btnPNG = document.getElementById("btnPNG");
    if (btnPNG) {
        btnPNG.onclick = async () => {
            // [수정] 다국어 적용
            if (!currentUser) { showToast(window.t('msg_login_required', "Login required."), "warn"); return; }

            const btn = btnPNG;
            const originalHTML = btn.innerHTML;
            btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${window.t('msg_saving', "Saving...")}`;
            btn.disabled = true;

            try {
                // 종이매대 / 멀티페이지 모드인지 감지
                const _pdMode = !!window.__pdMode;
                const _allPages = window.__pageDataList || pageDataList;
                const _isMulti = _pdMode && _allPages && _allPages.length > 1;

                if (_isMulti) {
                    // 현재 페이지 상태 저장 → 모든 페이지 PNG 순차 다운로드
                    if (typeof window.savePageState === 'function') window.savePageState();
                    const _pdFaceLabels = ['01_상단광고', '02_옆면', '03_선반', '04_하단'];
                    for (let i = 0; i < _allPages.length; i++) {
                        const json = _allPages[i];
                        const boardJson = (json.objects || []).find(o => o.isBoard);
                        if (!boardJson) continue;
                        const pw = (boardJson.width || canvas.width) * (boardJson.scaleX || 1);
                        const ph = (boardJson.height || canvas.height) * (boardJson.scaleY || 1);
                        const px = boardJson.left || 0;
                        const py = boardJson.top || 0;

                        const tempEl = document.createElement('canvas');
                        const tempCanvas = new fabric.StaticCanvas(tempEl);
                        tempCanvas.setWidth(pw);
                        tempCanvas.setHeight(ph);
                        tempCanvas.setBackgroundColor('#ffffff');

                        // mockup/excludeFromExport 제거
                        const filtered = { ...json };
                        if (filtered.objects) {
                            filtered.objects = filtered.objects
                                .filter(o => !o.isMockup && !o.excludeFromExport)
                                .map(o => o.isBoard ? { ...o, strokeWidth: 0, stroke: null, shadow: null } : o);
                        }

                        await new Promise(resolve => {
                            tempCanvas.loadFromJSON(filtered, () => {
                                tempCanvas.setBackgroundColor('#ffffff');
                                tempCanvas.setViewportTransform([1, 0, 0, 1, -px, -py]);
                                tempCanvas.renderAll();
                                setTimeout(resolve, 400);
                            });
                        });

                        const _maxPx = 150000000;
                        let _pngMult = 72 / 96;
                        const _basePx = pw * ph;
                        if (_basePx * _pngMult * _pngMult > _maxPx) _pngMult = Math.max(0.5, Math.floor(Math.sqrt(_maxPx / _basePx) * 10) / 10);
                        const dataUrl = tempCanvas.toDataURL({ format: 'png', multiplier: _pngMult });

                        const link = document.createElement('a');
                        const faceLabel = _pdFaceLabels[i] || ('0' + (i + 1) + '_face');
                        link.download = `design_${faceLabel}_${Date.now()}.png`;
                        link.href = dataUrl;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        tempCanvas.dispose();

                        // 브라우저 팝업 차단 방지 — 순차 다운로드 간 약간의 간격
                        await new Promise(r => setTimeout(r, 300));
                    }
                    showToast(window.t('msg_design_saved', "All faces downloaded!"), "success");
                } else {
                    // 단일 페이지: 현재 캔버스 그대로 캡처
                    const board = canvas.getObjects().find(o => o.isBoard);
                    const finalW = board ? board.width * board.scaleX : canvas.width;
                    const finalH = board ? board.height * board.scaleY : canvas.height;
                    const cropX = board ? board.left : 0;
                    const cropY = board ? board.top : 0;

                    const json = canvas.toJSON(['id', 'isBoard', 'selectable', 'evented', 'locked', 'isGuide', 'isMockup', 'excludeFromExport', 'isEffectGroup', 'isMainText', 'isClone', 'paintFirst', '_promoPanel', '_promoPanelBg']);

                    const tempEl = document.createElement('canvas');
                    const tempCanvas = new fabric.StaticCanvas(tempEl);
                    tempCanvas.setWidth(finalW);
                    tempCanvas.setHeight(finalH);
                    tempCanvas.setBackgroundColor('#ffffff');

                    await new Promise(resolve => {
                        tempCanvas.loadFromJSON(json, () => {
                            tempCanvas.setViewportTransform([1, 0, 0, 1, -cropX, -cropY]);
                            tempCanvas.renderAll();
                            setTimeout(resolve, 500);
                        });
                    });

                    const _maxPx = 150000000;
                    let _pngMult = 72 / 96;
                    const _basePx = finalW * finalH;
                    if (_basePx * _pngMult * _pngMult > _maxPx) _pngMult = Math.max(0.5, Math.floor(Math.sqrt(_maxPx / _basePx) * 10) / 10);
                    const dataUrl = tempCanvas.toDataURL({ format: 'png', multiplier: _pngMult });

                    const link = document.createElement('a');
                    link.download = `design_${new Date().getTime()}.png`;
                    link.href = dataUrl;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    tempCanvas.dispose();
                }

            } catch (err) {
                console.error("PNG 저장 실패:", err);
                showToast(window.t('msg_save_failed', "Save Failed."), "error");
            } finally {
                btn.disabled = false;
                btn.innerHTML = originalHTML;
            }
        };
    }

    // 3. PDF 다운로드 (★ 핵심: 주문 시스템 함수 호출 ★)
    const btnPDF = document.getElementById("btnPDF");
    if (btnPDF) {
        btnPDF.onclick = async () => {
            // [수정] fallback 추가
            if (!currentUser) { showToast(window.t('msg_login_required', "Login is required."), "warn"); return; }

            const btn = btnPDF;
            const originalText = btn.innerText;
            // [수정] 다국어 적용
            btn.innerText = window.t('msg_generating_print_pdf', "Generating PDF...");
            btn.disabled = true;

            try {
                const MM_TO_PX = 3.7795;
                const { jsPDF } = window.jspdf;

                // 종이매대 / 멀티페이지 모드인지 감지
                const _pdMode = !!window.__pdMode;
                const _allPages = window.__pageDataList || pageDataList;
                const _isMulti = _pdMode && _allPages && _allPages.length > 1;

                if (_isMulti) {
                    // ── 멀티 페이지 PDF (종이매대 4면 등) ──
                    // 현재 페이지 상태 저장 후 모든 페이지를 순차 렌더
                    if (typeof window.savePageState === 'function') window.savePageState();

                    let doc = null;
                    for (let i = 0; i < _allPages.length; i++) {
                        const json = _allPages[i];
                        const boardJson = (json.objects || []).find(o => o.isBoard);
                        if (!boardJson) continue;
                        const pw = (boardJson.width || canvas.width) * (boardJson.scaleX || 1);
                        const ph = (boardJson.height || canvas.height) * (boardJson.scaleY || 1);
                        const px = boardJson.left || 0;
                        const py = boardJson.top || 0;
                        const pwMM = pw / MM_TO_PX;
                        const phMM = ph / MM_TO_PX;

                        // 가상 캔버스에 페이지 로드
                        const tempEl = document.createElement('canvas');
                        const tempCanvas = new fabric.StaticCanvas(tempEl);
                        tempCanvas.setWidth(pw);
                        tempCanvas.setHeight(ph);
                        tempCanvas.setBackgroundColor('#ffffff');

                        const filtered = { ...json };
                        if (filtered.objects) {
                            filtered.objects = filtered.objects
                                .filter(o => !o.isMockup && !o.excludeFromExport && !o.isGuide)
                                .map(o => o.isBoard ? { ...o, strokeWidth: 0, stroke: null, shadow: null } : o);
                        }

                        await new Promise(resolve => {
                            tempCanvas.loadFromJSON(filtered, () => {
                                tempCanvas.setBackgroundColor('#ffffff');
                                tempCanvas.setViewportTransform([1, 0, 0, 1, -px, -py]);
                                tempCanvas.renderAll();
                                setTimeout(resolve, 400);
                            });
                        });

                        const _maxPx = 100000000;
                        const _basePx = pw * ph;
                        let _mult = 4;
                        if (_basePx * _mult * _mult > _maxPx) _mult = Math.max(2, Math.floor(Math.sqrt(_maxPx / _basePx)));
                        const imgData = tempCanvas.toDataURL({ format: 'png', multiplier: _mult });

                        if (!doc) {
                            doc = new jsPDF({ orientation: pwMM > phMM ? 'l' : 'p', unit: 'mm', format: [pwMM, phMM], compress: true });
                        } else {
                            doc.addPage([pwMM, phMM], pwMM > phMM ? 'l' : 'p');
                        }
                        doc.addImage(imgData, 'PNG', 0, 0, pwMM, phMM, undefined, 'NONE');
                        tempCanvas.dispose();
                    }

                    if (!doc) throw new Error('No valid pages to export');
                    const blob = doc.output('blob');
                    if (blob) {
                        downloadBlob(blob, `design_result_${Date.now()}.pdf`);
                        showToast(window.t('msg_design_saved', "PDF Downloaded!"), "success");
                    } else {
                        throw new Error("PDF Generation Failed.");
                    }
                } else {
                    // ── 단일 페이지 PDF ──
                    // ★ 라이브 캔버스에서 직접 고화질 캡처 (loadFromJSON 없음)
                    const board = canvas.getObjects().find(o => o.isBoard);
                    const finalW = board ? board.width * board.scaleX : canvas.width;
                    const finalH = board ? board.height * board.scaleY : canvas.height;
                    const cropX = board ? board.left : 0;
                    const cropY = board ? board.top : 0;

                    const pwMM = finalW / MM_TO_PX;
                    const phMM = finalH / MM_TO_PX;

                    // 현재 뷰포트/선택 상태 저장
                    const origVT = canvas.viewportTransform.slice();
                    const activeObj = canvas.getActiveObject();
                    canvas.discardActiveObject();

                    // 뷰포트를 대지 기준으로 리셋
                    canvas.setViewportTransform([1, 0, 0, 1, -cropX, -cropY]);
                    // 목업/가이드/보드 테두리 숨기기
                    const hiddenObjs = [];
                    canvas.getObjects().forEach(o => {
                        if (o.isMockup || o.excludeFromExport || o.isGuide) {
                            if (o.visible !== false) { o.visible = false; hiddenObjs.push(o); }
                        }
                        if (o.isBoard && (o.stroke || o.shadow)) {
                            o._origStroke = o.stroke; o._origShadow = o.shadow;
                            o.stroke = null; o.shadow = null; hiddenObjs.push(o);
                        }
                    });
                    canvas.renderAll();

                    // 고화질 캡처
                    const _maxPx = 100000000;
                    const _basePx = finalW * finalH;
                    let _mult = 4;
                    if (_basePx * _mult * _mult > _maxPx) _mult = Math.max(2, Math.floor(Math.sqrt(_maxPx / _basePx)));

                    const imgData = canvas.toDataURL({ format: 'png', multiplier: _mult, width: finalW, height: finalH, left: 0, top: 0 });

                    // 원래 상태 복원
                    hiddenObjs.forEach(o => {
                        if (o.isMockup || o.excludeFromExport || o.isGuide) o.visible = true;
                        if (o.isBoard) {
                            if (o._origStroke !== undefined) { o.stroke = o._origStroke; delete o._origStroke; }
                            if (o._origShadow !== undefined) { o.shadow = o._origShadow; delete o._origShadow; }
                        }
                    });
                    canvas.setViewportTransform(origVT);
                    if (activeObj) canvas.setActiveObject(activeObj);
                    canvas.renderAll();

                    // PDF 생성
                    const doc = new jsPDF({ orientation: pwMM > phMM ? 'l' : 'p', unit: 'mm', format: [pwMM, phMM], compress: true });
                    doc.addImage(imgData, 'PNG', 0, 0, pwMM, phMM, undefined, 'NONE');

                    const actualDPI = Math.round((finalW * _mult / pwMM) * 25.4);
                    console.log(`[PDF] ${Math.round(pwMM)}×${Math.round(phMM)}mm, ${Math.round(finalW*_mult)}×${Math.round(finalH*_mult)}px, ${actualDPI}DPI`);

                    const blob = doc.output('blob');
                    if (blob) {
                        downloadBlob(blob, `design_result_${Date.now()}.pdf`);
                        showToast(window.t('msg_design_saved', "PDF Downloaded!"), "success");
                    } else {
                        throw new Error("PDF Generation Failed.");
                    }
                }

            } catch (err) {
                console.error("PDF 생성 오류:", err);
                // [수정] 다국어 적용
                showToast(window.t('err_quote_gen_failed', "Error generating PDF.") + "\n" + err.message, "error");
            } finally {
                btn.disabled = false;
                btn.innerText = originalText;
            }
        };
    }
}

// ==========================================================
// [2] 유틸리티 및 헬퍼 함수
// ==========================================================
function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function downloadFile(url, fileName) { 
    const a = document.createElement("a"); a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); document.body.removeChild(a); 
}

function hexToCMYK(hex) {
    let c = 0, m = 0, y = 0, k = 0;
    hex = (hex.charAt(0) == "#") ? hex.substring(1, 7) : hex;
    if (hex.length != 6) return [0, 0, 0, 1]; 
    let r = parseInt(hex.substring(0, 2), 16);
    let g = parseInt(hex.substring(2, 4), 16);
    let b = parseInt(hex.substring(4, 6), 16);
    if (r === 0 && g === 0 && b === 0) return [0, 0, 0, 1];
    if (r === 255 && g === 255 && b === 255) return [0, 0, 0, 0];
    c = 1 - (r / 255); m = 1 - (g / 255); y = 1 - (b / 255);
    let minCMY = Math.min(c, Math.min(m, y));
    c = (c - minCMY) / (1 - minCMY); m = (m - minCMY) / (1 - minCMY); y = (y - minCMY) / (1 - minCMY); k = minCMY;
    return [c, m, y, k];
}

async function getSafeImageDataUrl(url) {
    if (!url) return null;
    return new Promise(resolve => {
        const timeout = setTimeout(() => {
            console.warn("[getSafeImageDataUrl] 15초 타임아웃:", url);
            resolve(null);
        }, 15000);
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.src = url;
        img.onload = () => {
            clearTimeout(timeout);
            const isMobile = window.innerWidth <= 768;
            const MAX_SIZE = isMobile ? 1500 : 3000;
            let w = img.width; let h = img.height;
            if (w > MAX_SIZE || h > MAX_SIZE) {
                if (w > h) { h = Math.round((h * MAX_SIZE) / w); w = MAX_SIZE; }
                else { w = Math.round((w * MAX_SIZE) / h); h = MAX_SIZE; }
            }
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            try { resolve(c.toDataURL('image/jpeg', isMobile ? 0.75 : 0.92)); } catch(e) { resolve(null); }
        };
        img.onerror = () => { clearTimeout(timeout); resolve(null); };
    });
}

// ==========================================================
// [3] PDF 폰트 로더
// ==========================================================
// [3] PDF 폰트 로더 (DB 연동형으로 업그레이드)
const fontBufferCache = {};

async function loadPdfFonts(doc) {
    let targetUrl = TARGET_FONT.url; // 기본값 (백업용)
    
    // 1. 에디터처럼 DB에서 폰트 주소 가져오기
    try {
        // 언어 코드 매핑 (kr->KR, jp->JA, us->US 등)
        const langMap = { 'kr': 'KR', 'jp': 'JA', 'ja': 'JA', 'us': 'EN', 'en': 'EN' };
        const dbLangCode = langMap[CURRENT_LANG_CODE] || 'KR';
        
        // Supabase DB 조회 (site_fonts 테이블)
        // 2026-05-22: 패브릭 페이지 등 sb 미초기화 환경에서 sb.from() null 오류 방지 — 없으면 CDN 기본 폰트 사용.
        if (sb) {
            const { data, error } = await sb
                .from('site_fonts')
                .select('file_url')
                .eq('site_code', dbLangCode)
                .order('id', { ascending: true }) // 정렬 기준
                .limit(1); // 가장 첫 번째 폰트 가져오기

            if (data && data.length > 0 && data[0].file_url) {
                targetUrl = data[0].file_url;
            } else {
                console.warn("[PDF] DB에 해당 언어 폰트가 없어 기본 설정 사용");
            }
        }
    } catch (err) {
        console.error("[PDF] DB 조회 중 오류 (기본값 사용):", err);
    }

    // 2. 확보된 주소로 폰트 다운로드 및 적용 (기존 로직 유지)
    if (!fontBufferCache[BASE_FONT_NAME]) {
        try {
            // [중요] fetch 옵션에 mode: 'cors' 명시
            const res = await fetch(targetUrl, { mode: 'cors' });
            if (res.ok) {
                fontBufferCache[BASE_FONT_NAME] = await res.arrayBuffer();
            } else {
                throw new Error(`다운로드 실패 상태코드: ${res.status}`);
            }
        } catch (e) { 
            console.error("폰트 다운로드 실패, 백업(KR) 시도:", e);
            try {
                // 실패 시 한국어 폰트라도 시도
                const backupRes = await fetch(FONT_CONFIG['kr'].url);
                if(backupRes.ok) fontBufferCache[BASE_FONT_NAME] = await backupRes.arrayBuffer();
            } catch(err) { console.error("백업 폰트 치명적 오류:", err); }
        }
    }
    
    if (fontBufferCache[BASE_FONT_NAME]) {
        const fontData = (function(buffer) {
            let binary = ''; const bytes = new Uint8Array(buffer); const len = bytes.byteLength;
            for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
            return window.btoa(binary);
        })(fontBufferCache[BASE_FONT_NAME]);

        if (!doc.existsFileInVFS(BASE_FONT_NAME + ".ttf")) {
            doc.addFileToVFS(BASE_FONT_NAME + ".ttf", fontData);
            doc.addFont(BASE_FONT_NAME + ".ttf", BASE_FONT_NAME, "normal");
            doc.addFont(BASE_FONT_NAME + ".ttf", BASE_FONT_NAME, "bold");
        }
        doc.setFont(BASE_FONT_NAME);
    }
}

function drawText(doc, text, x, y, options = {}, colorHex = "#000000") {
    if (!text) return;
    const [c, m, yk, k] = hexToCMYK(colorHex);
    doc.setTextColor(c, m, yk, k); 
    doc.setFont(BASE_FONT_NAME, options.weight || "normal");
    doc.text(String(text), x, y, options);
}

function drawLine(doc, x1, y1, x2, y2, colorHex = "#000000", width = 0.1) {
    const [c, m, yk, k] = hexToCMYK(colorHex);
    doc.setDrawColor(c, m, yk, k);
    doc.setLineWidth(width);
    doc.line(x1, y1, x2, y2);
}

function drawCell(doc, x, y, w, h, text, align='center', fontSize=9, isHeader=false) {
    doc.setFontSize(fontSize);
    if (isHeader) { doc.setFillColor(240, 240, 240); doc.rect(x, y, w, h, 'F'); }
    
    doc.setDrawColor(0); 
    doc.setLineWidth(0.1); 
    doc.rect(x, y, w, h);
    
    doc.setTextColor(0, 0, 0, 1);
    doc.setFont(BASE_FONT_NAME, isHeader ? 'bold' : 'normal');
    
    const textX = align === 'left' ? x + 2 : (align === 'right' ? x + w - 2 : x + w/2);
    
    // [수정] 텍스트가 배열(여러 줄)일 때 수직 중앙 정렬 계산
    if (Array.isArray(text)) {
        const lineHeight = fontSize * 0.45; // 줄 간격 보정값
        // 텍스트 블록의 전체 높이 계산 후 시작 Y좌표 설정
        const totalTextHeight = (text.length - 1) * lineHeight * 1.15;
        const startY = y + (h / 2) - (totalTextHeight / 2) + (fontSize / 3.5);
        
        doc.text(text, textX, startY, { align: align, lineHeightFactor: 1.15 });
    } else {
        // 한 줄일 때는 기존 방식 유지
        doc.text(String(text), textX, y + (h/2) + (fontSize/3.5), { align: align, maxWidth: w-4 });
    }
}

// ==========================================================
// [4] 벡터(아웃라인) PDF 생성 함수 (주문 시스템 로직)
// ==========================================================
export async function generateProductVectorPDF(inputData, w, h, x = 0, y = 0, perPageSizes = false) {
    if (!window.jspdf) return null;
    const pages = Array.isArray(inputData) ? inputData : [inputData];

    // 페이지 JSON에서 보드 크기 추출 헬퍼
    function getBoardFromJson(json) {
        if (!json || !json.objects) return null;
        return json.objects.find(o => o.isBoard);
    }

    try {
        const MM_TO_PX = 3.7795;
        const widthMM = w / MM_TO_PX; const heightMM = h / MM_TO_PX;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: widthMM > heightMM ? 'l' : 'p', unit: 'mm', format: [widthMM, heightMM], compress: true });

        for (let i = 0; i < pages.length; i++) {
            const json = pages[i];

            // 페이지별 사이즈 계산 (종이매대 등 페이지별 보드 크기가 다른 경우)
            var pw = w, ph = h, px = x, py = y;
            if (perPageSizes) {
                var board = getBoardFromJson(json);
                if (board) {
                    pw = (board.width || w) * (board.scaleX || 1);
                    ph = (board.height || h) * (board.scaleY || 1);
                    px = board.left || 0;
                    py = board.top || 0;
                }
            }
            var pwMM = pw / MM_TO_PX, phMM = ph / MM_TO_PX;

            if (i > 0) doc.addPage([pwMM, phMM], pwMM > phMM ? 'l' : 'p');
            else if (perPageSizes && i === 0) {
                // 첫 페이지도 크기 재설정
                doc.internal.pageSize.width = pwMM;
                doc.internal.pageSize.height = phMM;
            }

            // 가상 캔버스 생성
            const tempElement = document.createElement('canvas');
            const tempCanvas = new fabric.StaticCanvas(tempElement);
            tempCanvas.setWidth(pw); tempCanvas.setHeight(ph);
            tempCanvas.setBackgroundColor('#ffffff'); // 배경 흰색

            // 목업 오브젝트 제거 + 대지 정리 (PDF에 불필요한 에디터 속성 제거)
            const filteredJson = { ...json };
            if (filteredJson.objects) {
                filteredJson.objects = filteredJson.objects
                    .filter(o => !o.isMockup && !o.excludeFromExport)
                    .map(o => o.isBoard ? { ...o, strokeWidth: 0, stroke: null, shadow: null } : o);
            }

            await new Promise((resolve) => {
                tempCanvas.loadFromJSON(filteredJson, () => {
                    // ★ 배경 복원 (loadFromJSON이 덮어쓸 수 있음)
                    tempCanvas.setBackgroundColor('#ffffff');
                    // ★ 핵심: 뷰포트를 이동시켜서 대지 영역을 (0,0)으로 맞춤
                    if (filteredJson.objects) tempCanvas.setViewportTransform([1, 0, 0, 1, -px, -py]);
                    tempCanvas.renderAll();
                    setTimeout(resolve, 500);
                });
            });

            // 텍스트 패스 변환 (글자 깨짐 방지)
            try { await convertCanvasTextToPaths(tempCanvas); } catch(convErr) { console.warn("텍스트 패스 변환 실패:", convErr); }

            // ★ 안전장치: 변환 안 된 텍스트가 남아있으면 래스터로 전환 (외계어 방지)
            const hasText = (objs) => objs.some(o => {
                if (['i-text', 'text', 'textbox'].includes(o.type)) return true;
                if (o.type === 'group') return hasText(o.getObjects());
                return false;
            });

            if (hasText(tempCanvas.getObjects())) {
                // 텍스트 잔여 → SVG 사용 불가, 래스터(이미지)로 안전하게 출력
                console.warn("[벡터PDF] 미변환 텍스트 발견 → 래스터 전환");
                tempCanvas.renderAll();
                const maxPixels = 67108864; // 64M pixels - 고해상도 인쇄용
                const basePixels = pw * ph;
                let mult = 4;
                if (basePixels * mult * mult > maxPixels) mult = Math.max(1, Math.floor(Math.sqrt(maxPixels / basePixels)));
                const imgData = tempCanvas.toDataURL({ format: 'jpeg', quality: 0.98, multiplier: mult });
                doc.addImage(imgData, 'JPEG', 0, 0, pwMM, phMM);
            } else {
                // 모든 텍스트가 패스로 변환됨 → SVG 벡터 출력
                const svgStr = tempCanvas.toSVG({
                    viewBox: { x: 0, y: 0, width: pw, height: ph },
                    width: pw, height: ph,
                    suppressPreamble: true
                });
                const parser = new DOMParser();
                const svgElem = parser.parseFromString(svgStr, "image/svg+xml").documentElement;
                await doc.svg(svgElem, { x: 0, y: 0, width: pwMM, height: phMM });
            }
            tempCanvas.dispose();
        }
        return doc.output('blob');
    } catch (e) { console.error("Vector Gen Error:", e); return null; }
}

// Google Fonts 전체 파일 URL 캐시 (CSS v1 API 사용 → unicode-range 서브셋 없이 전체 파일)
let _googleFontUrlMap = null;
async function buildGoogleFontUrlMap() {
    if (_googleFontUrlMap) return _googleFontUrlMap;
    _googleFontUrlMap = {};

    // window.DYNAMIC_FONTS에서 Google Fonts 목록 가져오기
    const dynamicFonts = window.DYNAMIC_FONTS || [];
    const googleFonts = dynamicFonts.filter(f => f.is_google_font && f.font_family);
    if (googleFonts.length === 0) return _googleFontUrlMap;

    // Google Fonts CSS v1 API: 서브셋 분할 없이 전체 폰트 파일 1개 반환
    // 폰트 수가 많으면 URL이 길어지므로 20개씩 나눠서 요청
    const batchSize = 20;
    for (let i = 0; i < googleFonts.length; i += batchSize) {
        const batch = googleFonts.slice(i, i + batchSize);
        const families = batch.map(f => f.font_family.replace(/ /g, '+')).join('|');
        const cssUrl = `https://fonts.googleapis.com/css?family=${families}`;
        try {
            const resp = await fetch(cssUrl);
            const css = await resp.text();
            const blocks = css.split('@font-face');
            for (const block of blocks) {
                const familyMatch = block.match(/font-family:\s*['"]?([^'";\n}]+)['"]?\s*;/);
                const urlMatch = block.match(/src:\s*[^;]*url\(([^)]+)\)/);
                if (familyMatch && urlMatch) {
                    const family = familyMatch[1].trim();
                    const url = urlMatch[1].replace(/['"]/g, '');
                    if (!_googleFontUrlMap[family]) {
                        _googleFontUrlMap[family] = url;
                    }
                }
            }
        } catch(e) {
            console.warn('[패스변환] Google Fonts CSS v1 요청 실패:', e);
        }
    }
    console.log("[패스변환] Google Fonts URL 맵 구축 완료:", Object.keys(_googleFontUrlMap).length, "개");
    return _googleFontUrlMap;
}

// 텍스트 패스 변환 헬퍼 (벡터 PDF용)
// ★ 그룹 내 Z-order 유지 + 에러 로깅
async function convertCanvasTextToPaths(fabricCanvas) {
    if (!window.opentype) { console.warn("[패스변환] opentype.js 없음"); return; }

    // 1. DB site_fonts 테이블에서 폰트 URL 로드
    const fontList = [];
    try {
        const { data } = await sb.from('site_fonts').select('font_family, file_url');
        if (data) data.forEach(f => fontList.push({
            original: f.font_family,
            normalized: f.font_family.toLowerCase().replace(/[\s\-_]/g, ''),
            url: f.file_url
        }));
    } catch(e) { console.warn("[패스변환] 폰트 목록 로드 실패:", e); }

    // 2. Google Fonts URL 맵 구축
    const googleFontMap = await buildGoogleFontUrlMap();

    const loadedFonts = {};
    const findFontUrl = (name) => {
        if (!name) return TARGET_FONT.url;
        const target = name.toLowerCase().replace(/[\s\-_]/g, '');

        // 1단계: DB site_fonts - 정확히 일치
        const exactMatch = fontList.find(f => f.normalized === target);
        if (exactMatch) return exactMatch.url;

        // 2단계: DB site_fonts - 부분 일치
        const partialMatch = fontList.find(f =>
            (target.includes(f.normalized) && f.normalized.length > 3) ||
            (f.normalized.includes(target) && target.length > 3)
        );
        if (partialMatch) return partialMatch.url;

        // 3단계: fonts.js FONT_URLS 직접 검색
        if (FONT_URLS?.[name]) return FONT_URLS[name];

        // 4단계: fonts.js FONT_ALIASES → FONT_URLS
        const aliasKey = FONT_ALIASES?.[name];
        if (aliasKey && FONT_URLS?.[aliasKey]) return FONT_URLS[aliasKey];

        // 5단계: Google Fonts CSS에서 추출한 URL (WOFF2)
        if (googleFontMap[name]) return googleFontMap[name];
        // 대소문자 무시 검색
        const googleKey = Object.keys(googleFontMap).find(k =>
            k.toLowerCase().replace(/[\s\-_]/g, '') === target
        );
        if (googleKey) return googleFontMap[googleKey];

        console.warn("[패스변환] 폰트 URL 미발견, 폴백 사용:", name);
        return TARGET_FONT.url;
    };

    // 폰트 로드 헬퍼 (실패 시 폴백 폰트 재시도)
    const loadFont = async (url) => {
        if (loadedFonts[url]) return loadedFonts[url];
        try {
            const buffer = await (await fetch(url)).arrayBuffer();
            loadedFonts[url] = window.opentype.parse(buffer);
            return loadedFonts[url];
        } catch(e) {
            console.warn("[패스변환] 폰트 파일 로드/파싱 실패:", url, e.message);
            // WOFF2 파싱 실패 시 폴백
            if (url !== TARGET_FONT.url) {
                console.warn("[패스변환] 폴백 폰트로 재시도");
                return loadFont(TARGET_FONT.url);
            }
            throw e;
        }
    };

    // 단일 텍스트 → 패스 변환
    const textToPath = async (obj) => {
        const fontUrl = findFontUrl(obj.fontFamily);
        let font;
        try {
            font = await loadFont(fontUrl);
        } catch(e) {
            console.warn("[패스변환] 폰트 로드 실패, 폴백 시도:", obj.fontFamily, e.message);
            font = await loadFont(TARGET_FONT.url);
        }

        // 폰트에 해당 글리프가 있는지 검증 (첫 글자로 체크)
        const testChar = (obj.text || '').replace(/[\s\d\.\,\-]/g, '').charAt(0);
        if (testChar && font.charToGlyph) {
            const glyph = font.charToGlyph(testChar);
            if (glyph && glyph.index === 0 && fontUrl !== TARGET_FONT.url) {
                // .notdef 글리프 = 해당 문자 없음 → 폴백 폰트 사용
                console.warn("[패스변환] 글리프 미지원, 폴백:", obj.fontFamily, testChar);
                font = await loadFont(TARGET_FONT.url);
            }
        }

        const fontSize = obj.fontSize;
        const lineHeightPx = obj.lineHeight * fontSize;
        const textLines = (obj.type === 'textbox' && obj.textLines && obj.textLines.length > 0)
            ? obj.textLines
            : obj.text.split(/\r\n|\r|\n/);
        let startY = -(textLines.length * lineHeightPx / 2) + (fontSize * 0.8);

        let fullPathData = "";
        textLines.forEach((line, li) => {
            if (line.trim()) {
                const lineWidth = font.getAdvanceWidth(line, fontSize);
                let lineX = -obj.width / 2;
                if (obj.textAlign === 'center') lineX = -lineWidth / 2;
                else if (obj.textAlign === 'right') lineX = (obj.width / 2) - lineWidth;
                fullPathData += font.getPath(line, lineX, startY + (li * lineHeightPx), fontSize).toPathData(2);
            }
        });

        return new fabric.Path(fullPathData, {
            fill: obj.fill, stroke: obj.stroke, strokeWidth: obj.strokeWidth,
            scaleX: obj.scaleX, scaleY: obj.scaleY, angle: obj.angle,
            left: obj.left, top: obj.top, originX: obj.originX, originY: obj.originY,
            opacity: obj.opacity, shadow: obj.shadow,
            paintFirst: obj.paintFirst || 'fill',
            strokeLineJoin: obj.strokeLineJoin || 'miter',
            strokeLineCap: obj.strokeLineCap || 'butt'
        });
    };

    // 그룹 내부 텍스트 처리 (Z-order 유지: _objects 배열 직접 교체)
    const processGroup = async (grp) => {
        // ★ _objects 직접 접근 (getObjects()는 일부 fabric 버전에서 복사본 반환)
        const objs = grp._objects || grp.getObjects();
        for (let i = 0; i < objs.length; i++) {
            const obj = objs[i];
            if (obj.type === 'group') {
                await processGroup(obj);
            } else if (['i-text', 'text', 'textbox'].includes(obj.type)) {
                try {
                    const pathObj = await textToPath(obj);
                    pathObj.group = grp;
                    objs[i] = pathObj;
                    obj.group = undefined;
                } catch (err) {
                    console.warn("[패스변환] 그룹 내 텍스트 변환 실패:", obj.text, err.message);
                }
            }
        }
        // ★ 그룹 변경 알림 → SVG 렌더링 시 반영
        grp.dirty = true;
        if (grp._calcBounds) grp._calcBounds();
    };

    // 최상위 오브젝트 처리
    const topObjects = fabricCanvas.getObjects().slice();
    for (let i = 0; i < topObjects.length; i++) {
        const obj = topObjects[i];
        if (obj.type === 'group') {
            await processGroup(obj);
        } else if (['i-text', 'text', 'textbox'].includes(obj.type)) {
            try {
                const pathObj = await textToPath(obj);
                const canvasIdx = fabricCanvas.getObjects().indexOf(obj);
                fabricCanvas.remove(obj);
                if (canvasIdx >= 0) fabricCanvas.insertAt(pathObj, canvasIdx);
                else fabricCanvas.add(pathObj);
            } catch (err) {
                console.warn("[패스변환] 텍스트 변환 실패:", obj.text, err.message);
            }
        }
    }
}

// 래스터(이미지) PDF 생성 함수
export async function generateRasterPDF(inputData, w, h, x = 0, y = 0, perPageSizes = false) {
    if (!window.jspdf) return null;
    const pages = Array.isArray(inputData) ? inputData : [inputData];

    function getBoardFromJson(json) {
        if (!json || !json.objects) return null;
        return json.objects.find(o => o.isBoard);
    }

    try {
        const MM_TO_PX = 3.7795;
        const widthMM = w / MM_TO_PX; const heightMM = h / MM_TO_PX;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: widthMM > heightMM ? 'l' : 'p', unit: 'mm', format: [widthMM, heightMM], compress: true });

        for (let i = 0; i < pages.length; i++) {
            const pageJson = { ...pages[i] };

            // 페이지별 사이즈 계산
            var pw = w, ph = h, px = x, py = y;
            if (perPageSizes) {
                var board = getBoardFromJson(pageJson);
                if (board) {
                    pw = (board.width || w) * (board.scaleX || 1);
                    ph = (board.height || h) * (board.scaleY || 1);
                    px = board.left || 0;
                    py = board.top || 0;
                }
            }
            var pwMM = pw / MM_TO_PX, phMM = ph / MM_TO_PX;

            if (i > 0) doc.addPage([pwMM, phMM], pwMM > phMM ? 'l' : 'p');
            else if (perPageSizes && i === 0) {
                doc.internal.pageSize.width = pwMM;
                doc.internal.pageSize.height = phMM;
            }

            // ★ 초고화질 인쇄용: 300 DPI 기준 multiplier 계산
            // 300 DPI = 11.811 px/mm, 기본 캔버스 = 3.7795 px/mm
            // 필요 multiplier = 300 DPI / 기본 DPI ≈ 3.125 → 최소 4배
            const isMobileDevice = window.innerWidth <= 768;
            const targetDPI = isMobileDevice ? 200 : 300;
            const baseDPI = MM_TO_PX * 25.4; // ~96 DPI
            let mult = Math.ceil(targetDPI / baseDPI); // 300/96 ≈ 4
            if (mult < 3) mult = 3;
            // 메모리 안전장치: 최대 100M 픽셀
            const maxPixels = 100000000;
            const basePixels = pw * ph;
            if (basePixels * mult * mult > maxPixels) {
                mult = Math.max(2, Math.floor(Math.sqrt(maxPixels / basePixels)));
            }

            const tempEl = document.createElement('canvas');
            const tempCvs = new fabric.StaticCanvas(tempEl);
            tempCvs.setWidth(pw); tempCvs.setHeight(ph);
            tempCvs.setBackgroundColor('#ffffff');

            // 목업 오브젝트 제거 + 대지 정리
            if (pageJson.objects) {
                pageJson.objects = pageJson.objects
                    .filter(o => !o.isMockup && !o.excludeFromExport)
                    .map(o => o.isBoard ? { ...o, strokeWidth: 0, stroke: null, shadow: null } : o);
            }

            await new Promise(resolve => {
                tempCvs.loadFromJSON(pageJson, () => {
                    tempCvs.setBackgroundColor('#ffffff');
                    tempCvs.setViewportTransform([1, 0, 0, 1, -px, -py]);
                    tempCvs.renderAll();
                    setTimeout(resolve, 600);
                });
            });

            // ★ 초고화질 PNG 캡처 (무손실) → PDF 삽입
            const imgData = tempCvs.toDataURL({ format: 'png', multiplier: mult });
            doc.addImage(imgData, 'PNG', 0, 0, pwMM, phMM, undefined, 'NONE');

            const actualW = Math.round(pw * mult);
            const actualH = Math.round(ph * mult);
            const actualDPI = Math.round((actualW / pwMM) * 25.4);
            console.log(`[PDF] 페이지${i+1}: ${Math.round(pwMM)}×${Math.round(phMM)}mm, ${actualW}×${actualH}px, ${actualDPI}DPI, mult=${mult}`);

            tempCvs.dispose();
        }
        return doc.output('blob');
    } catch (e) { console.error("[PDF] 래스터 생성 오류:", e); return null; }
}

// 고화질 PNG Blob 생성 (주문 시 관리자에게 전송용)
export async function generateDesignPNG(jsonData, w, h, x = 0, y = 0) {
    const tempEl = document.createElement('canvas');
    const tempCvs = new fabric.StaticCanvas(tempEl);
    tempCvs.setWidth(w); tempCvs.setHeight(h);
    tempCvs.setBackgroundColor('#ffffff');

    const pageJson = { ...(Array.isArray(jsonData) ? jsonData[0] : jsonData) };
    if (pageJson.objects) {
        pageJson.objects = pageJson.objects
            .filter(o => !o.isMockup && !o.excludeFromExport)
            .map(o => o.isBoard ? { ...o, strokeWidth: 0, stroke: null, shadow: null } : o);
    }

    await new Promise(resolve => {
        tempCvs.loadFromJSON(pageJson, () => {
            tempCvs.setBackgroundColor('#ffffff');
            tempCvs.setViewportTransform([1, 0, 0, 1, -x, -y]);
            tempCvs.renderAll();
            setTimeout(resolve, 600);
        });
    });

    const _maxPx = 150000000; // 150M pixels
    const _basePx = w * h;
    let mult = 6;
    if (_basePx * mult * mult > _maxPx) mult = Math.max(2, Math.floor(Math.sqrt(_maxPx / _basePx)));

    const dataUrl = tempCvs.toDataURL({ format: 'png', multiplier: mult });
    tempCvs.dispose();

    const resp = await fetch(dataUrl);
    return await resp.blob();
}

// ==========================================================
// [4-B] 박스 배치도 PDF (Box Layout / Nesting)
// ==========================================================

export async function generateBoxLayoutPDF(sheets, boxDims, faceJsons) {
    if (!window.jspdf || !sheets || sheets.length === 0) return null;

    const { jsPDF } = window.jspdf;
    const SHEET_W_MM = 2400;
    const SHEET_H_MM = 1200;
    const MM_TO_PX = 3.7795;

    const doc = new jsPDF({
        orientation: 'l',
        unit: 'mm',
        format: [SHEET_W_MM, SHEET_H_MM],
        compress: true
    });

    try {
        for (let s = 0; s < sheets.length; s++) {
            if (s > 0) doc.addPage([SHEET_W_MM, SHEET_H_MM], 'l');

            const sheet = sheets[s];

            // Sheet border
            doc.setDrawColor(200, 200, 200);
            doc.setLineWidth(0.5);
            doc.rect(0, 0, SHEET_W_MM, SHEET_H_MM);

            // Sheet info label (top-right)
            doc.setFontSize(20);
            doc.setTextColor(150, 150, 150);
            doc.text('Sheet ' + (s + 1) + ' / ' + sheets.length, SHEET_W_MM - 20, 30, { align: 'right' });
            doc.setFontSize(14);
            doc.text('Box: ' + boxDims.w + ' x ' + boxDims.h + ' x ' + boxDims.d + ' mm', SHEET_W_MM - 20, 50, { align: 'right' });

            // Render each face piece
            for (const piece of sheet.pieces) {
                const faceJson = faceJsons[piece.faceIndex];
                if (!faceJson) continue;

                // 1. Determine face canvas pixel size
                const faceWpx = Math.round(piece.w * MM_TO_PX);
                const faceHpx = Math.round(piece.h * MM_TO_PX);

                // 2. Create temp canvas and load face design
                const tempEl = document.createElement('canvas');
                const tempCvs = new fabric.StaticCanvas(tempEl);

                // If rotated, we need to render at original dimensions then rotate
                const origFaceW = piece.rotated ? piece.h : piece.w;
                const origFaceH = piece.rotated ? piece.w : piece.h;
                const origWpx = Math.round(origFaceW * MM_TO_PX);
                const origHpx = Math.round(origFaceH * MM_TO_PX);

                tempCvs.setWidth(origWpx);
                tempCvs.setHeight(origHpx);
                tempCvs.setBackgroundColor('#ffffff');

                // Filter out mockup/export-excluded objects
                const pageJson = { ...faceJson };
                if (pageJson.objects) {
                    pageJson.objects = pageJson.objects.filter(o => !o.isMockup && !o.excludeFromExport);
                }

                await new Promise(resolve => {
                    tempCvs.loadFromJSON(pageJson, () => {
                        tempCvs.renderAll();
                        setTimeout(resolve, 200);
                    });
                });

                // 3. Capture face as image
                const maxPixels = 33554432; // 32M pixels - 박스 배치도 고해상도
                const basePixels = origWpx * origHpx;
                let mult = 1;
                if (basePixels * 16 <= maxPixels) mult = 4;
                else if (basePixels * 9 <= maxPixels) mult = 3;
                else if (basePixels * 4 <= maxPixels) mult = 2;
                const imgData = tempCvs.toDataURL({ format: 'jpeg', quality: 0.95, multiplier: mult });
                tempCvs.dispose();

                // 4. Place on PDF
                if (piece.rotated) {
                    // For rotated pieces: render image rotated 90deg using a temp canvas
                    const rotCanvas = document.createElement('canvas');
                    rotCanvas.width = faceWpx * mult;
                    rotCanvas.height = faceHpx * mult;
                    const ctx = rotCanvas.getContext('2d');
                    const img = await loadImage(imgData);
                    ctx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
                    ctx.rotate(-Math.PI / 2);
                    ctx.drawImage(img, -rotCanvas.height / 2, -rotCanvas.width / 2, rotCanvas.height, rotCanvas.width);
                    const rotData = rotCanvas.toDataURL('image/jpeg', 0.9);
                    doc.addImage(rotData, 'JPEG', piece.x, piece.y, piece.w, piece.h);
                } else {
                    doc.addImage(imgData, 'JPEG', piece.x, piece.y, piece.w, piece.h);
                }

                // 5. Cut line border (blue)
                doc.setDrawColor(0, 0, 200);
                doc.setLineWidth(0.3);
                doc.rect(piece.x, piece.y, piece.w, piece.h);

                // 6. Face label
                doc.setFontSize(12);
                doc.setTextColor(0, 0, 180);
                doc.text(piece.labelKr || piece.label, piece.x + 5, piece.y + 14);
                doc.setFontSize(9);
                doc.setTextColor(100, 100, 100);
                doc.text(piece.w + 'x' + piece.h + 'mm', piece.x + 5, piece.y + 24);
            }
        }

        return doc.output('blob');
    } catch (e) {
        console.error('generateBoxLayoutPDF error:', e);
        return null;
    }
}

// Helper: load image from dataUrl
function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

// ==========================================================
// [4-C] 가벽 분판 PDF (Wall Panel Split)
// 허니콤보드 인쇄판 최대 1000mm 기준으로 자동 분할
// 예: 2000×2000mm 벽 2장 → 1000×2000mm 패널 4장
// ==========================================================
export async function generateWallPanelPDF(pdfPages, wallConfigs, boardX, boardY) {
    if (!window.jspdf) return null;

    const MAX_PANEL_W = 1000; // mm — 인쇄기 최대 폭
    const MM_TO_PX = 3.7795;
    const doubleSided = window.__wallConfig?.doubleSided || false;
    const pagesPerWall = doubleSided ? 2 : 1;

    // ── 패널 목록 생성 ──
    const panels = [];
    wallConfigs.forEach((cfg, wi) => {
        const nPanels = Math.ceil(cfg.widthMM / MAX_PANEL_W);
        const panelW = Math.round(cfg.widthMM / nPanels); // 균등 분할

        for (let face = 0; face < pagesPerWall; face++) {
            const pageIdx = wi * pagesPerWall + face;
            if (pageIdx >= pdfPages.length) return;

            for (let p = 0; p < nPanels; p++) {
                const isLast = (p === nPanels - 1);
                const thisW = isLast ? (cfg.widthMM - panelW * p) : panelW;
                panels.push({
                    wallIdx: wi, face, panelIdx: p, totalPanels: nPanels,
                    wMM: thisW, hMM: cfg.heightMM,
                    offsetMM: p * panelW,
                    pageJson: pdfPages[pageIdx]
                });
            }
        }
    });
    if (panels.length === 0) return null;

    try {
        const { jsPDF } = window.jspdf;
        const f = panels[0];
        const doc = new jsPDF({
            orientation: f.hMM >= f.wMM ? 'p' : 'l',
            unit: 'mm', format: [f.wMM, f.hMM], compress: true
        });

        for (let i = 0; i < panels.length; i++) {
            const pn = panels[i];
            if (i > 0) doc.addPage([pn.wMM, pn.hMM], pn.hMM >= pn.wMM ? 'p' : 'l');

            const pxW = Math.round(pn.wMM * MM_TO_PX);
            const pxH = Math.round(pn.hMM * MM_TO_PX);
            const offsetPx = Math.round(pn.offsetMM * MM_TO_PX);

            const tempEl = document.createElement('canvas');
            const tempCvs = new fabric.StaticCanvas(tempEl);
            tempCvs.setWidth(pxW);
            tempCvs.setHeight(pxH);
            tempCvs.setBackgroundColor('#ffffff');

            const filtered = { ...pn.pageJson };
            if (filtered.objects) {
                filtered.objects = filtered.objects
                    .filter(o => !o.isMockup && !o.excludeFromExport)
                    .map(o => o.isBoard ? { ...o, strokeWidth: 0, stroke: null, shadow: null } : o);
            }

            await new Promise(resolve => {
                tempCvs.loadFromJSON(filtered, () => {
                    tempCvs.setBackgroundColor('#ffffff');
                    // 뷰포트 이동: 대지 원점 + 패널 수평 오프셋
                    tempCvs.setViewportTransform([1, 0, 0, 1, -(boardX + offsetPx), -boardY]);
                    tempCvs.renderAll();
                    setTimeout(resolve, 500);
                });
            });

            // 고해상도 래스터 출력 (인쇄용)
            const maxPx = 67108864;
            const basePx = pxW * pxH;
            let mult = 4;
            if (basePx * mult * mult > maxPx) mult = Math.max(1, Math.floor(Math.sqrt(maxPx / basePx)));
            const imgData = tempCvs.toDataURL({ format: 'jpeg', quality: 0.98, multiplier: mult });
            doc.addImage(imgData, 'JPEG', 0, 0, pn.wMM, pn.hMM);
            tempCvs.dispose();
        }

        return doc.output('blob');
    } catch (e) {
        console.error('generateWallPanelPDF error:', e);
        return null;
    }
}

// ==========================================================
// [5] 견적서, 명세서, 영수증, 지시서 (order.js용)
// ==========================================================

export async function generateQuotationPDF(orderInfo, cartItems, discountRate = 0, usedMileage = 0, usedDeposit = 0) {
    if (!window.jspdf && window.loadEditorLibraries) await window.loadEditorLibraries();
    if (!window.jspdf) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    await loadPdfFonts(doc);
    // [수정] 언어에 맞는 제목 사용
    return generateCommonDocument(doc, TEXT.quote_title, orderInfo, cartItems, discountRate, usedMileage, usedDeposit);
}

export async function generateTransactionStatementPDF(orderInfo, cartItems, discountRate = 0, usedMileage = 0, usedDeposit = 0) {
    if (!window.jspdf && window.loadEditorLibraries) await window.loadEditorLibraries();
    if (!window.jspdf) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    await loadPdfFonts(doc);
    return generateCommonDocument(doc, TEXT.statement_title, orderInfo, cartItems, discountRate, usedMileage, usedDeposit);
}

export async function generateReceiptPDF(orderInfo, cartItems, discountRate = 0, usedMileage = 0, usedDeposit = 0) {
    if (!window.jspdf && window.loadEditorLibraries) await window.loadEditorLibraries();
    if (!window.jspdf) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    await loadPdfFonts(doc);
    return generateCommonDocument(doc, TEXT.receipt_title, orderInfo, cartItems, discountRate, usedMileage, usedDeposit);
}

// 공통 문서 생성기 (견적서/명세서/영수증)
// 공통 문서 생성기 (견적서/명세서/영수증) - 다국어 완벽 적용
async function generateCommonDocument(doc, title, orderInfo, cartItems, discountRate, usedMileage, usedDeposit = 0) {
    doc.setFontSize(26); 
    // 제목 출력
    drawText(doc, title, 105, 22, { align: 'center', weight: 'bold' });
    drawLine(doc, 15, 28, 195, 28, "#000000", 0.5); 

    const topY = 35; const leftX = 15;
    doc.setFontSize(10);
    
    // [수정] 수신자 정보 (다국어 라벨 TEXT 사용)
    drawText(doc, TEXT.recipient, leftX, topY);
    drawText(doc, `${TEXT.name}  ${orderInfo.manager || '-'}`, leftX, topY+8);
    drawText(doc, `${TEXT.phone}  ${orderInfo.phone || '-'}`, leftX, topY+14);
    drawText(doc, `${TEXT.address}  ${orderInfo.address || '-'}`, leftX, topY+20, { maxWidth: 85 });

    const boxX = 105; const boxY = 32; const cellH = 7; const labelW = 20; const valW = 70;
    
    // [수정] 공급자 정보 (한국/일본/미국 정보 자동 전환)
    const pLabels = TEXT.provider_labels;
    const pValues = TEXT.provider_values;
    const providerInfo = [ 
        [pLabels[0], pValues[0]], 
        [pLabels[1], pValues[1]], 
        [pLabels[2], pValues[2]], 
        [pLabels[3], pValues[3]], 
        [pLabels[4], pValues[4]], 
        [pLabels[5], pValues[5]] 
    ];

    providerInfo.forEach((row, i) => {
        const curY = boxY + (i * cellH);
        drawCell(doc, boxX, curY, labelW, cellH, row[0], 'center', 9, true);
        drawCell(doc, boxX+labelW, curY, valW, cellH, row[1], 'left', 9, false);
    });

    // 직인 이미지
    if (STAMP_IMAGE_URL) {
        try {
            const response = await fetch(STAMP_IMAGE_URL);
            const blob = await response.blob();
            const reader = new FileReader();
            await new Promise(resolve => {
                reader.onloadend = () => {
                    if (reader.result) doc.addImage(reader.result, 'PNG', boxX+labelW+45, boxY+cellH+1, 14, 14);
                    resolve();
                };
                reader.readAsDataURL(blob);
            });
        } catch(e) {}
    }

    let y = 85;
    const cols = [8, 45, 47, 16, 28, 36];
    // [수정] 테이블 헤더 다국어 적용
    const headers = TEXT.headers;
    let curX = 15;
    headers.forEach((h, i) => { drawCell(doc, curX, y, cols[i], 8, h, 'center', 10, true); curX += cols[i]; });
    y += 8;

    const _cr = window.SITE_CONFIG && window.SITE_CONFIG.CURRENCY_RATE;
    let totalAmt = 0; let no = 1;
    let nonDiscountableAmt = 0; // 2026-05-22: 구매금액 할인 비적용 항목 합계 (금액주문/원판)
    cartItems.forEach(item => {
        // 2026-05-22: 패브릭(cotton-print) 항목은 product 객체가 없어 견적서에서 누락되던 버그.
        //   fabricCode/title 로 합성 product 를 만들어 포함 (단가 = 라인총액/수량, 할인 중복 방지).
        if (!item.product) {
            // 2026-05-22: 패브릭 항목 — cart shape(fabricCode/title/orderWcm) 과
            //   DB복원 shape(product_code/fabric/width_cm) 둘 다 인식해야 견적서 누락 안 됨.
            var _isFab = item.fabricCode || item.fabricName || item.title || item.product_name
                || item.fabric || item.orderWcm != null || item.width_cm != null
                || item.source === 'cotton-print' || item.__source === 'cotton-print';
            if (_isFab) {
                var _fq = item.qtyValue || item.qty || 1;
                var _fline = item.price || item.subtotal || 0;
                var _funit = _fq > 0 ? Math.round(_fline / _fq) : _fline;
                var _fname = item.title || item.fabricName || item.product_name || item.fabric || '원단';
                var _fwmm = item.width_mm || (item.orderWcm ? Math.round(item.orderWcm * 10) : (item.width_cm ? Math.round(item.width_cm * 10) : 0));
                var _fhmm = item.height_mm || (item.orderHcm ? Math.round(item.orderHcm * 10) : (item.height_cm ? Math.round(item.height_cm * 10) : 0));
                item = Object.assign({}, item, {
                    qty: _fq,
                    product: {
                        name: _fname, name_jp: _fname, name_us: _fname,
                        price: _funit, code: item.fabricCode || item.product_code || '',
                        w_mm: _fwmm,
                        h_mm: _fhmm,
                        _calculated_price: true   // export 의 수량할인 재적용 방지 (이미 반영된 가격)
                    }
                });
            } else {
                return;
            }
        }

        // 2026-05-22: 구매금액 할인 비적용 항목 판별 — simple_order _soCalcCartTotal 과 동일하게
        //   금액주문(21355677)·원판(raw board)은 할인 base 에서 제외. (그래야 견적서 할인액=결제 할인액)
        var _ndCode = String((item.product && item.product.code) || '');
        var _ndCat = String((item.product && item.product.category) || '').toLowerCase();
        var _ndTop = '';
        try { if (window._getTopCategoryCode && item.product && item.product.category) _ndTop = String(window._getTopCategoryCode(item.product.category) || '').toLowerCase(); } catch (e) {}
        var _ndName = (((item.product && item.product.name) || '') + ' ' + ((item.product && item.product.name_kr) || '') + ' ' + ((item.product && item.product.name_us) || '')).toLowerCase();
        var _isAmtOrder = _ndCode === '21355677' || _ndCode === '21355677_copy';
        var _isRawBoard = _ndCat === 'wholesale board prices' || _ndCat.indexOf('raw') >= 0 || _ndCat.indexOf('원판') >= 0
            || _ndTop === 'wholesale board prices' || _ndTop.indexOf('raw') >= 0 || _ndTop.indexOf('원판') >= 0
            || _ndCode.toLowerCase().indexOf('hb_rb') === 0 || _ndCode.toLowerCase().indexOf('hb_raw') === 0
            || /원판|raw\s*board|raw\s*sheet/.test(_ndName);
        // 2026-05-30: 베스트굿즈 — 100개+ 50%만 적용, 금액티어/PRO/일반수량할인 모두 제외
        var _isBestGoodsItem = !!item._isBestGoods;
        var _isPresetGoodsItem = !!item._isPresetGoods;
        var _isAmountDiscExempt = _isAmtOrder || _isRawBoard || _isBestGoodsItem;
        var _beforeItemAmt = totalAmt;

        // 다국어 상품명/가격 선택 로직
        // price는 항상 KRW 등가 (addProductToCartDirectly에서 역환산 완료)
        let pdfName = item.product.name;
        let pdfPrice = item.product.price;
        let pdfOptionLabel = TEXT.opt_default;

        // ★ 2026-05-18: 면적가(현수막 등)·박스·자유인쇄커팅은 카트에 저장된 실제 산출 단가를 사용.
        //    item.product.price 는 m² 단가/기본가라 그대로 쓰면 견적서 금액이 결제 금액과 어긋남.
        // 2026-06-08: customSize.unit (회베 계산기 결과) 가 있으면 cutPrint/customSize 무관 우선 사용.
        //   이전엔 cutPrint 면 무조건 150K(full)/100K(half) 하드코딩 → 회베 계산 (예: 20×30cm = 3,000원) 무시되던 버그.
        if (item.customSize && typeof item.customSize.unit === 'number' && item.customSize.unit > 0) {
            pdfPrice = item.customSize.unit;
            if (item.wallSide === 'double' || item.wall_side === 'double') pdfPrice *= 2;
        } else if (item.cutPrint) {
            // 옛 데이터 (customSize 누락) — 한판/반판 flat 가격 fallback
            pdfPrice = (item.cutPrint.size === 'half') ? 100000 : 150000;
            if (item.wallSide === 'double' || item.wall_side === 'double') pdfPrice *= 2;
        } else if (item.boxSize && typeof item.boxSize.unit === 'number') {
            pdfPrice = item.boxSize.unit;
        }
        if (item.rawBoardDouble) pdfPrice = pdfPrice * 2;
        // 2026-05-30: 키링 양면 — 단가 ×2
        if (item._presetType === 'keyring' && item._keyringSide === 'double') {
            pdfPrice = pdfPrice * 2;
        }

        // ★ 가벽: 벽면 상세 표시 (extraFields 또는 product 내부에서 읽기)
        const _wallPanelsList = item._wallPanels || (item.product && item.product._wallPanels) || null;
        const _hasWallPanels = _wallPanelsList && _wallPanelsList.length > 0;
        if (_hasWallPanels) {
            // 벽면 제품: 상품명에서 괄호 상세 제거, 간단하게 표시
            pdfName = (item.product.name || '').replace(/\s*\(벽면.+\)/, '');
            if (!pdfName.trim()) pdfName = '허니콤 가벽';
        } else if (item.pageCount && item.pageCount > 1) {
            pdfName += ` (${item.pageCount}면)`;
        }

        // 제품 사이즈 표시
        const _wMm = item.product.w_mm || item.product.width_mm || 0;
        const _hMm = item.product.h_mm || item.product.height_mm || 0;
        const optParts = [];
        if (_hasWallPanels) {
            optParts.push(`${_wallPanelsList.length}벽면 ${item.product._wallTotalPanels || ''}칸`);
            if (item.product._wallDiscountRate > 0) optParts.push(`할인${Math.round(item.product._wallDiscountRate*100)}%`);
        } else if (_wMm && _hMm) {
            optParts.push(`${Math.round(_wMm)}x${Math.round(_hMm)}mm`);
        }
        // 2026-05-30: 티셔츠 — 사이즈별/인쇄 방식/인쇄 위치 옵션 컬럼에 표시
        if (item._presetType === 'tshirt') {
            if (item._tshirtSizes) {
                var _tsP = item._tshirtSizes;
                var _szArr = [];
                if (_tsP.S) _szArr.push('S ' + _tsP.S);
                if (_tsP.M) _szArr.push('M ' + _tsP.M);
                if (_tsP.L) _szArr.push('L ' + _tsP.L);
                if (_szArr.length) {
                    var _szPfx = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? 'サイズ: ' :
                                 (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Size: ' : '사이즈: ';
                    optParts.push(_szPfx + _szArr.join(' / '));
                }
            }
            if (item._tshirtPrintMethod) {
                var _pmPfx = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '印刷: ' :
                             (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Print: ' : '인쇄: ';
                var _pmLblPdf = item._tshirtPrintMethod === 'dtg' ? 'DTG'
                              : item._tshirtPrintMethod === 'dtf' ? 'DTF'
                              : item._tshirtPrintMethod === 'hologram' ? ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? 'ホログラム' : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Hologram' : '홀로그램')
                              : item._tshirtPrintMethod;
                optParts.push(_pmPfx + _pmLblPdf);
            }
            var _areasPdf = Array.isArray(item._tshirtPrintAreas) ? item._tshirtPrintAreas : (item._tshirtPrintArea ? [item._tshirtPrintArea] : null);
            if (_areasPdf && _areasPdf.length) {
                var _paPfx = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '位置: ' :
                             (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Area: ' : '위치: ';
                var _areaNamesPdf = _areasPdf.map(function(a){
                    if (a === 'front_logo') return (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '前面ロゴ' : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Front logo' : '앞면 로고';
                    if (a === 'front_full') return (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '前面全体' : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Full front' : '앞면 전체';
                    if (a === 'back_full')  return (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '背面全体' : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Full back' : '뒷면 전체';
                    return a;
                });
                optParts.push(_paPfx + _areaNamesPdf.join(' + '));
            }
        }
        // 2026-05-30: 키링 단면/양면 — 견적서 규격 컬럼에 표시
        if (item._presetType === 'keyring' && item._keyringSide) {
            var _sidePrefix = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '印刷面: ' :
                              (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Side: ' : '인쇄면: ';
            var _sideTxt;
            if (item._keyringSide === 'double') {
                _sideTxt = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '両面 (×2)' :
                           (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Double (×2)' : '양면 (×2)';
            } else {
                _sideTxt = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '片面' :
                           (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Single' : '단면';
            }
            optParts.push(_sidePrefix + _sideTxt);
        }
        // 2026-05-30: 키링/코롯토 선택된 모양 (1~6) — 견적서 규격 컬럼에 표시
        if (item._keyringCut && item._keyringCut.label) {
            var _cutLbl = item._keyringCut.label;
            if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') && item._keyringCut.label_jp) _cutLbl = item._keyringCut.label_jp;
            else if ((CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') && item._keyringCut.label_en) _cutLbl = item._keyringCut.label_en;
            var _cutPrefix = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? 'カット: ' :
                             (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Cut: ' : '모양: ';
            optParts.push(_cutPrefix + item._keyringCut.id + '. ' + _cutLbl);
        }
        // 또한 사용자 정의 사이즈(키링/코롯토 pill 결과) 도 표시
        if (item.customSize && item.customSize.w_cm) {
            var _szPrefix = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? 'サイズ: ' :
                            (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Size: ' : '사이즈: ';
            optParts.push(_szPrefix + item.customSize.w_cm + '×' + item.customSize.h_cm + 'cm');
        }
        // ★ addon 이름은 별도 └ 행으로 표시하므로 규격 컬럼에 넣지 않음 (챗봇 견적서와 동일)
        if (optParts.length > 0) pdfOptionLabel = optParts.join('\n');

        if (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') {
            if (item.product.name_jp) pdfName = item.product.name_jp;
            if (_cr && _cr.JP) pdfPrice = Math.round(pdfPrice * _cr.JP);
        } else if (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') {
            if (item.product.name_us) pdfName = item.product.name_us;
            if (_cr && _cr.US) pdfPrice = Math.round(pdfPrice * _cr.US * 100) / 100;
        }

        const nameColWidth = cols[1];

        // ★ 벽면 제품: 첫 행은 상품명만, 하위 행에 각 벽면 상세 + 정확한 금액
        if (_hasWallPanels) {
            const sqmPrice = item.product._wallUnitPricePerSqm || 0;
            const dRate = item.product._wallDiscountRate || 0;
            const wallQty = item.qty || 1;  // ★ 핵심 수정: 가벽 수량 반영 (28개, 8개 등)

            // 각 벽면의 할인 적용 금액 합산
            let wallSubtotal = 0;
            const wallRows = _wallPanelsList.map((wp, wi) => {
                const wArea = (wp.w * wp.h) / 1000000;
                const wRawPrice = Math.floor(wArea * sqmPrice * (wp.side || 1) / 100) * 100;
                const wDiscounted = dRate > 0 ? Math.floor(wRawPrice * (1 - dRate) / 100) * 100 : wRawPrice;
                wallSubtotal += wDiscounted;
                return { wp, wi, wArea, wDiscounted };
            });

            // ★ qty 곱셈 적용 — 한 벽면 구성을 N개 주문하면 wallSubtotal × N이 진짜 합계
            totalAmt += wallSubtotal * wallQty;

            // 각 벽면을 개별 행으로 표시 (요약 행 없이 바로 상세)
            wallRows.forEach(({ wp, wi, wArea, wDiscounted }) => {
                const sideLabel = wp.side === 2 ? '양면' : '단면';
                const wName = `${pdfName}\n벽면${wi+1}: ${wp.w/1000}m × ${wp.h/1000}m`;
                const splitW = doc.splitTextToSize(wName, nameColWidth - 4);
                const rh = Math.max(8, 4 + (splitW.length * 5));
                // 수량 컬럼: "양면 × 28" 형태 (qty>1일 때) / "양면" (qty=1)
                const qtyDisplay = wallQty > 1 ? `${sideLabel}\n× ${wallQty}` : sideLabel;
                const rowAmount = wDiscounted * wallQty;  // ★ 행별 금액도 qty 반영
                curX = 15;
                drawCell(doc, curX, y, cols[0], rh, no++, 'center'); curX += cols[0];
                drawCell(doc, curX, y, cols[1], rh, splitW, 'left', 8); curX += cols[1];
                drawCell(doc, curX, y, cols[2], rh, `${wArea.toFixed(1)}㎡`, 'left', 8); curX += cols[2];
                drawCell(doc, curX, y, cols[3], rh, qtyDisplay, 'center', 8); curX += cols[3];
                drawCell(doc, curX, y, cols[4], rh, wallQty > 1 ? formatCurrencyForPDF(wDiscounted) : '', 'right', 8); curX += cols[4];
                drawCell(doc, curX, y, cols[5], rh, formatCurrencyForPDF(rowAmount), 'right', 8);
                y += rh;
                if(y > 260) { doc.addPage(); y = 20; }
            });

            // 할인 표시 행
            if (dRate > 0) {
                curX = 15;
                drawCell(doc, curX, y, cols[0], 7, '', 'center'); curX += cols[0];
                drawCell(doc, curX, y, cols[1] + cols[2], 7, `  (${Math.round(dRate*100)}% 수량 할인 적용)`, 'left', 8); curX += cols[1] + cols[2];
                drawCell(doc, curX, y, cols[3], 7, '', 'center'); curX += cols[3];
                drawCell(doc, curX, y, cols[4], 7, '', 'right'); curX += cols[4];
                drawCell(doc, curX, y, cols[5], 7, '', 'right');
                y += 7;
                if(y > 260) { doc.addPage(); y = 20; }
            }
        } else {
            // ★ 수량 할인 적용 (order.js renderCartUI와 동일 로직)
            const _pCode2 = item.product.code || '';
            const _pCat2 = item.product.category || '';
            const _pTopCat2 = window._getTopCategoryCode ? window._getTopCategoryCode(_pCat2) : '';
            // 2026-05-30: 베스트굿즈는 일반 수량할인 (20/30/40%) 비적용 → 별도 100개+ 50% 만 적용
            const _noDiscount2 = _pCode2 === '21355677' || _pCode2 === '21355677_copy'
                || _pTopCat2 === 'Wholesale Board Prices'
                || _pTopCat2 === 'honeycomb_board'
                || _pTopCat2 === '123456789'
                || _pCat2 === 'hb_display_wall' || _pCode2.startsWith('hb_dw')
                || item.product._calculated_price
                || _isBestGoodsItem;
            let _qtyDiscRate2 = 0;
            if (!_noDiscount2 && item.qty >= 3) {
                if (item.qty >= 501) _qtyDiscRate2 = 0.50;
                else if (item.qty >= 101) _qtyDiscRate2 = 0.40;
                else if (item.qty >= 10) _qtyDiscRate2 = 0.30;
                else _qtyDiscRate2 = 0.20;
            }
            // 2026-05-30: 베스트굿즈 — 100개+ 50% 할인 (티셔츠는 인쇄비에서 별도 할인 — 상품가 고정)
            if (_isBestGoodsItem && item._presetType !== 'tshirt' && item.qty >= 100) {
                _qtyDiscRate2 = 0.50;
            }

            // 2026-05-15: simple_order 가벽 (wallSize, wallSide) — recalc()과 동일한 면적/양면/세로3m 가산.
            //   기존엔 단순 pdfPrice × qty 라 단면/세로3m 무시되어 견적서 금액이 결제 금액보다 작게 나옴.
            let rawTotal;
            let _wallSizeLine = '';
            let _wallDispQty = item.qty;   // 2026-09-15(버그#53): 가벽 수량 = 폭(m) × 면수. 양면 6m → 12 (단가 pdfPrice 와 곱해 총액 일치).
            if (item.wallSize && item.wallSize.w_m) {
                const _wM = parseFloat(item.wallSize.w_m) || 1;
                const _hM = parseFloat(item.wallSize.h_m) || 0;
                const _sideMult = (item.wallSide === 'double') ? 2 : 1;
                _wallDispQty = _wM * _sideMult;
                const _baseSubtotal = (pdfPrice || 0) * _wM * _sideMult;
                // 세로 3m면 가로 m당 +50,000원 (양면이면 ×2) — recalc() 와 동일
                const _heightExtra = (_hM === 3) ? 50000 * _wM * _sideMult : 0;
                rawTotal = _baseSubtotal + _heightExtra;
                // 규격/옵션 칼럼에 가벽 사이즈/면 표시
                const _sideLbl = (item.wallSide === 'double') ? '양면' : '단면';
                _wallSizeLine = `${_wM}m × ${_hM}m · ${_sideLbl}`
                    + (_heightExtra > 0 ? `\n세로 3m 추가 +${(50000 * _wM * _sideMult).toLocaleString()}원` : '');
                pdfOptionLabel = _wallSizeLine;
            } else {
                rawTotal = (pdfPrice || 0) * (item.qty || 1);
            }
            const _qtyDiscAmt2 = Math.floor(rawTotal * _qtyDiscRate2 / 100) * 100;
            const pTotal = rawTotal - _qtyDiscAmt2;
            totalAmt += pTotal;

            const splitTitle = doc.splitTextToSize(pdfName, nameColWidth - 4);
            const lineCount = splitTitle.length;
            const rowHeight = Math.max(8, 4 + (lineCount * 5));

            curX = 15;
            drawCell(doc, curX, y, cols[0], rowHeight, no++, 'center'); curX += cols[0];
            drawCell(doc, curX, y, cols[1], rowHeight, splitTitle, 'left'); curX += cols[1];
            drawCell(doc, curX, y, cols[2], rowHeight, pdfOptionLabel, 'left'); curX += cols[2];
            drawCell(doc, curX, y, cols[3], rowHeight, String(_wallDispQty), 'center'); curX += cols[3];

            const priceStr = formatCurrencyForPDF(pdfPrice);
            const totalStr = formatCurrencyForPDF(pTotal);

            drawCell(doc, curX, y, cols[4], rowHeight, priceStr, 'right'); curX += cols[4];
            drawCell(doc, curX, y, cols[5], rowHeight, totalStr, 'right');

            y += rowHeight;
            if(y > 260) { doc.addPage(); y = 20; }

            // 수량 할인 표시 행
            if (_qtyDiscRate2 > 0) {
                curX = 15;
                drawCell(doc, curX, y, cols[0], 7, '', 'center'); curX += cols[0];
                drawCell(doc, curX, y, cols[1] + cols[2], 7, `  (${Math.round(_qtyDiscRate2*100)}% ${TEXT.discount || '할인'})`, 'left', 8); curX += cols[1] + cols[2];
                drawCell(doc, curX, y, cols[3], 7, '', 'center'); curX += cols[3];
                drawCell(doc, curX, y, cols[4], 7, '', 'right'); curX += cols[4];
                drawCell(doc, curX, y, cols[5], 7, '-' + formatCurrencyForPDF(_qtyDiscAmt2), 'right', 8);
                y += 7;
                if(y > 260) { doc.addPage(); y = 20; }
            }
        }

        if (item.selectedAddons) {
            Object.values(item.selectedAddons).forEach(code => {
                const add = ADDON_DB[code];
                if (!add) {
                    // ADDON_DB에 없는 옵션도 이름이라도 표시
                    const fallbackName = code.replace(/_/g, ' ');
                    const addonName = "└ " + fallbackName;
                    const splitAddon = doc.splitTextToSize(addonName, nameColWidth - 4);
                    const addonRows = splitAddon.length;
                    const addonHeight = Math.max(8, 4 + (addonRows * 5));
                    curX = 15;
                    drawCell(doc, curX, y, cols[0], addonHeight, "", 'center'); curX += cols[0];
                    drawCell(doc, curX, y, cols[1], addonHeight, splitAddon, 'left', 8); curX += cols[1];
                    drawCell(doc, curX, y, cols[2], addonHeight, TEXT.opt_add, 'left', 8); curX += cols[2];
                    drawCell(doc, curX, y, cols[3], addonHeight, "1", 'center'); curX += cols[3];
                    drawCell(doc, curX, y, cols[4], addonHeight, "-", 'right'); curX += cols[4];
                    drawCell(doc, curX, y, cols[5], addonHeight, "-", 'right');
                    y += addonHeight;
                    if(y > 260) { doc.addPage(); y = 20; }
                    return;
                }
                // 2026-05-30: 키링/코롯토(presetHasHooks) — 고리 옵션은 300원·제품 수량만큼 자동 곱셈
                //   손수건 등 고리 없는 프리셋은 DB 가격 그대로
                //   티셔츠 — 사이즈·색상 추가금 0원
                var _hasHooksPdf = !!item._presetHasHooks;
                var _isTshirtPdf = (item._presetType === 'tshirt');
                let uQty = (item.addonQuantities && item.addonQuantities[code]) || 1;
                if (_hasHooksPdf && uQty < (item.qty || 1)) uQty = item.qty || 1;

                // [수정] 옵션 가격 다국어 처리 (ADDON_DB.price는 KRW 등가 - config.js에서 역환산 완료)
                let addPrice = _hasHooksPdf ? 300 : (_isTshirtPdf ? 0 : add.price);
                let addName = add.display_name || add.name;
                if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp')) {
                    if (_cr && _cr.JP) addPrice = Math.round(addPrice * _cr.JP);
                    if (add.name_jp) addName = add.name_jp;
                } else if (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') {
                    if (_cr && _cr.US) addPrice = Math.round(addPrice * _cr.US * 100) / 100;
                    if (add.name_us) addName = add.name_us;
                }

                const aTotal = addPrice * uQty; totalAmt += aTotal;
                // 2026-06-29: 파인텍스 — 선택 색상을 옵션명에 괄호로 표기
                if (code === 'hb_finetex' && item.finetexColor) addName = addName + ' (' + item.finetexColor + ')';
                const addonName = "└ " + addName;
                const splitAddon = doc.splitTextToSize(addonName, nameColWidth - 4);
                const addonRows = splitAddon.length;
                const addonHeight = Math.max(8, 4 + (addonRows * 5));

                curX = 15;
                drawCell(doc, curX, y, cols[0], addonHeight, "", 'center'); curX += cols[0];
                drawCell(doc, curX, y, cols[1], addonHeight, splitAddon, 'left', 8); curX += cols[1];
                drawCell(doc, curX, y, cols[2], addonHeight, TEXT.opt_add, 'left', 8); curX += cols[2];
                drawCell(doc, curX, y, cols[3], addonHeight, String(uQty), 'center'); curX += cols[3];
                drawCell(doc, curX, y, cols[4], addonHeight, formatCurrencyForPDF(addPrice), 'right'); curX += cols[4];
                drawCell(doc, curX, y, cols[5], addonHeight, formatCurrencyForPDF(aTotal), 'right');
                
                y += addonHeight;
                if(y > 260) { doc.addPage(); y = 20; }
            });
        }

        // 2026-05-30: 티셔츠 — 인쇄 위치별 인쇄비 (로고 3000, 앞면전체 8000, 뒷면전체 8000 / 장)
        //   3장+ 50% 할인
        if (item._presetType === 'tshirt') {
            var _areasFeePdf = Array.isArray(item._tshirtPrintAreas) ? item._tshirtPrintAreas : (item._tshirtPrintArea ? [item._tshirtPrintArea] : []);
            if (_areasFeePdf.length > 0) {
                var _FEE_PDF = { front_logo: 3000, front_full: 8000, back_full: 8000 };
                var _basePerPc = 0;
                _areasFeePdf.forEach(function(a){ _basePerPc += (_FEE_PDF[a] || 0); });
                var _mlt = (item.qty >= 3) ? 0.5 : 1;
                var _printUnit = Math.round(_basePerPc * _mlt);
                var _printQty = (item.qty || 0);
                if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') && _cr && _cr.JP) _printUnit = Math.round(_printUnit * _cr.JP);
                else if ((CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') && _cr && _cr.US) _printUnit = Math.round(_printUnit * _cr.US * 100) / 100;
                var _printTotal = _printUnit * _printQty;
                if (_printTotal > 0) {
                    totalAmt += _printTotal;
                    var _discTxt = (item.qty >= 3) ? ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? ' (3枚以上で50%割引)' : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? ' (3+ pcs: 50% off)' : ' (3장 이상이라 50% 할인)') : '';
                    var _printName = '└ ' + ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '印刷費' : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Print fee' : '인쇄비') + ' (' + _areasFeePdf.join('+') + ')' + _discTxt;
                    var _printSplit = doc.splitTextToSize(_printName, nameColWidth - 4);
                    var _printH = Math.max(8, 4 + (_printSplit.length * 5));
                    curX = 15;
                    drawCell(doc, curX, y, cols[0], _printH, '', 'center'); curX += cols[0];
                    drawCell(doc, curX, y, cols[1], _printH, _printSplit, 'left', 8); curX += cols[1];
                    drawCell(doc, curX, y, cols[2], _printH, TEXT.opt_add, 'left', 8); curX += cols[2];
                    drawCell(doc, curX, y, cols[3], _printH, String(_printQty), 'center'); curX += cols[3];
                    drawCell(doc, curX, y, cols[4], _printH, formatCurrencyForPDF(_printUnit), 'right'); curX += cols[4];
                    drawCell(doc, curX, y, cols[5], _printH, formatCurrencyForPDF(_printTotal), 'right');
                    y += _printH;
                    if (y > 260) { doc.addPage(); y = 20; }
                }
            }
        }

        // 2026-05-30: 프리셋 굿즈 개별포장 (3종)
        //   포장없음=0 / 내지인쇄·상단인쇄=5만원 정액 (수량 무관)
        //   legacy boolean _presetWrap (구 카트) → 200원/개 환산 유지
        if (_isPresetGoodsItem) {
            var _wt3 = item._presetWrapType;
            var _wrapUnit = 0;
            var _wrapQty = 1;
            var _wrapTotal = 0;
            var _wrapNameKo = '';
            // 2026-09-21(사장님): 조립 및 개별포장 1,000/개 · 라벨인쇄포장 2,000/개 · 비조립 무포장 무료
            if (_wt3 === 'insert') {
                _wrapUnit = 1000; _wrapQty = item.qty || 1; _wrapTotal = _wrapUnit * _wrapQty; _wrapNameKo = '조립 및 개별포장';
            } else if (_wt3 === 'top') {
                _wrapUnit = 2000; _wrapQty = item.qty || 1; _wrapTotal = _wrapUnit * _wrapQty; _wrapNameKo = '라벨인쇄포장';
            }
            if (_wrapTotal > 0) {
                if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') && _cr && _cr.JP) {
                    _wrapUnit = Math.round(_wrapUnit * _cr.JP);
                    _wrapTotal = Math.round(_wrapTotal * _cr.JP);
                } else if ((CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') && _cr && _cr.US) {
                    _wrapUnit = Math.round(_wrapUnit * _cr.US * 100) / 100;
                    _wrapTotal = Math.round(_wrapTotal * _cr.US * 100) / 100;
                }
                totalAmt += _wrapTotal;
                var _wrapNameLocalized = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp')
                    ? (_wt3 === 'insert' ? '組立・個別包装' : _wt3 === 'top' ? 'ラベル印刷包装' : '非組立・無包装')
                    : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en')
                        ? (_wt3 === 'insert' ? 'Assembled + individual wrap' : _wt3 === 'top' ? 'Label print wrap' : 'No assembly / no wrap')
                        : _wrapNameKo;
                var _wrapName = '└ ' + _wrapNameLocalized;
                var _wrapSplit = doc.splitTextToSize(_wrapName, nameColWidth - 4);
                var _wrapH = Math.max(8, 4 + (_wrapSplit.length * 5));
                curX = 15;
                drawCell(doc, curX, y, cols[0], _wrapH, '', 'center'); curX += cols[0];
                drawCell(doc, curX, y, cols[1], _wrapH, _wrapSplit, 'left', 8); curX += cols[1];
                drawCell(doc, curX, y, cols[2], _wrapH, TEXT.opt_add, 'left', 8); curX += cols[2];
                drawCell(doc, curX, y, cols[3], _wrapH, String(_wrapQty), 'center'); curX += cols[3];
                drawCell(doc, curX, y, cols[4], _wrapH, formatCurrencyForPDF(_wrapUnit), 'right'); curX += cols[4];
                drawCell(doc, curX, y, cols[5], _wrapH, formatCurrencyForPDF(_wrapTotal), 'right');
                y += _wrapH;
                if (y > 260) { doc.addPage(); y = 20; }
            }
        }

        // 2026-05-22: 받침대(뒷받침) — 다중 종류·수량 (배열) + 레거시 단일 호환.
        var _bsList = Array.isArray(item.baseStands) ? item.baseStands
                    : (item.baseStand && Number(item.baseStand.fee) > 0 ? [item.baseStand] : []);
        _bsList.forEach(function (bs) {
            if (!bs || !(Number(bs.fee) > 0)) return;
            let bsPrice = Number(bs.fee);
            const bsQty = Number(bs.qty) || 1;
            if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp')) { if (_cr && _cr.JP) bsPrice = Math.round(bsPrice * _cr.JP); }
            else if (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') { if (_cr && _cr.US) bsPrice = Math.round(bsPrice * _cr.US * 100) / 100; }
            const bsTotal = bsPrice * bsQty;
            totalAmt += bsTotal;
            const bsName = "└ " + (bs.label || (TEXT.opt_add || '받침대'));
            const splitBs = doc.splitTextToSize(bsName, nameColWidth - 4);
            const bsHeight = Math.max(8, 4 + (splitBs.length * 5));
            curX = 15;
            drawCell(doc, curX, y, cols[0], bsHeight, "", 'center'); curX += cols[0];
            drawCell(doc, curX, y, cols[1], bsHeight, splitBs, 'left', 8); curX += cols[1];
            drawCell(doc, curX, y, cols[2], bsHeight, TEXT.opt_add, 'left', 8); curX += cols[2];
            drawCell(doc, curX, y, cols[3], bsHeight, String(bsQty), 'center'); curX += cols[3];
            drawCell(doc, curX, y, cols[4], bsHeight, formatCurrencyForPDF(bsPrice), 'right'); curX += cols[4];
            drawCell(doc, curX, y, cols[5], bsHeight, formatCurrencyForPDF(bsTotal), 'right');
            y += bsHeight;
            if(y > 260) { doc.addPage(); y = 20; }
        });

        // 2026-06-13: 디자인 의뢰비 — 견적서에 명시적인 별도 행으로 표시
        if (item.designRequest && item.designRequest.total) {
            var _dr = item.designRequest;
            var _drUnit = _dr.unit_price || 0;
            var _drQty = _dr.qty || 1;
            var _drTotal = _dr.total || (_drUnit * _drQty);
            if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') && _cr && _cr.JP) {
                _drUnit = Math.round(_drUnit * _cr.JP);
                _drTotal = Math.round(_drTotal * _cr.JP);
            } else if ((CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') && _cr && _cr.US) {
                _drUnit = Math.round(_drUnit * _cr.US * 100) / 100;
                _drTotal = Math.round(_drTotal * _cr.US * 100) / 100;
            }
            totalAmt += _drTotal;
            var _drNameLocalized = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp')
                ? 'デザイン依頼費'
                : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en')
                    ? 'Design request fee'
                    : '디자인 의뢰비';
            var _drSpecLocalized = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp')
                ? ((_dr.product_label || 'デザイン') + ' · ' + _drQty + '件')
                : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en')
                    ? ((_dr.product_label || 'Design') + ' · ' + _drQty)
                    : ((_dr.product_label || '디자인') + ' · ' + _drQty + '건');
            var _drName = '└ ' + _drNameLocalized;
            var _drSplit = doc.splitTextToSize(_drName, nameColWidth - 4);
            var _drH = Math.max(8, 4 + (_drSplit.length * 5));
            curX = 15;
            drawCell(doc, curX, y, cols[0], _drH, '', 'center'); curX += cols[0];
            drawCell(doc, curX, y, cols[1], _drH, _drSplit, 'left', 8); curX += cols[1];
            drawCell(doc, curX, y, cols[2], _drH, _drSpecLocalized, 'left', 8); curX += cols[2];
            drawCell(doc, curX, y, cols[3], _drH, String(_drQty), 'center'); curX += cols[3];
            drawCell(doc, curX, y, cols[4], _drH, formatCurrencyForPDF(_drUnit), 'right'); curX += cols[4];
            drawCell(doc, curX, y, cols[5], _drH, formatCurrencyForPDF(_drTotal), 'right');
            y += _drH;
            if (y > 260) { doc.addPage(); y = 20; }
        }

        // 2026-06-13: 칼선작업 (배경제거 + 누끼 + 받침) — 별도 행
        if (item.cutlineWork || (item.cutlineFee && item.cutlineFee > 0) || (item.cutlineCharCount && item.cutlineCharCount > 0)) {
            var _clN = item.cutlineCharCount || 1;
            var _clFee = item.cutlineFee || (_clN * 10000);
            if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') && _cr && _cr.JP) _clFee = Math.round(_clFee * _cr.JP);
            else if ((CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') && _cr && _cr.US) _clFee = Math.round(_clFee * _cr.US * 100) / 100;
            var _clUnit = Math.round(_clFee / Math.max(1, _clN));
            totalAmt += _clFee;
            var _clNameLoc = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? '✂ カット作業 (背景除去 + 罫線 + 台座)'
                : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? '✂ Cutline work (bg removal + cutline + base)'
                : '✂ 칼선작업 (배경제거 + 누끼 + 받침)';
            var _clSplit = doc.splitTextToSize('└ ' + _clNameLoc, nameColWidth - 4);
            var _clH = Math.max(8, 4 + (_clSplit.length * 5));
            curX = 15;
            drawCell(doc, curX, y, cols[0], _clH, '', 'center'); curX += cols[0];
            drawCell(doc, curX, y, cols[1], _clH, _clSplit, 'left', 8); curX += cols[1];
            drawCell(doc, curX, y, cols[2], _clH, TEXT.opt_add, 'left', 8); curX += cols[2];
            drawCell(doc, curX, y, cols[3], _clH, String(_clN), 'center'); curX += cols[3];
            drawCell(doc, curX, y, cols[4], _clH, formatCurrencyForPDF(_clUnit), 'right'); curX += cols[4];
            drawCell(doc, curX, y, cols[5], _clH, formatCurrencyForPDF(_clFee), 'right');
            y += _clH;
            if (y > 260) { doc.addPage(); y = 20; }
        }

        // 2026-06-13: 가벽 형태 (ㄱ자 / ㄷ자) 코너 추가비 — 별도 행
        if (item.wallShape && item.wallShape !== 'straight' && item.wallShapeFee && item.wallShapeFee > 0) {
            var _wsFee = item.wallShapeFee;
            if ((CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') && _cr && _cr.JP) _wsFee = Math.round(_wsFee * _cr.JP);
            else if ((CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') && _cr && _cr.US) _wsFee = Math.round(_wsFee * _cr.US * 100) / 100;
            totalAmt += _wsFee;
            var _wsLbl = item.wallShape === 'L' ? 'L자' : (item.wallShape === 'U' ? 'U자/ㄷ자' : item.wallShape);
            var _wsNameLoc = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? ('壁面形状 (' + _wsLbl + ') コーナー追加費')
                : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? ('Wall shape (' + _wsLbl + ') corner fee')
                : ('가벽 형태 (' + _wsLbl + ') 코너 추가비');
            var _wsSplit = doc.splitTextToSize('└ ' + _wsNameLoc, nameColWidth - 4);
            var _wsH = Math.max(8, 4 + (_wsSplit.length * 5));
            curX = 15;
            drawCell(doc, curX, y, cols[0], _wsH, '', 'center'); curX += cols[0];
            drawCell(doc, curX, y, cols[1], _wsH, _wsSplit, 'left', 8); curX += cols[1];
            drawCell(doc, curX, y, cols[2], _wsH, TEXT.opt_add, 'left', 8); curX += cols[2];
            drawCell(doc, curX, y, cols[3], _wsH, '1', 'center'); curX += cols[3];
            drawCell(doc, curX, y, cols[4], _wsH, formatCurrencyForPDF(_wsFee), 'right'); curX += cols[4];
            drawCell(doc, curX, y, cols[5], _wsH, formatCurrencyForPDF(_wsFee), 'right');
            y += _wsH;
            if (y > 260) { doc.addPage(); y = 20; }
        }

        // 2026-06-11: ADDON_DB 누락 (예: b0001 보조받침) 보정 — 실제 카트 라인 합계와 비교해 차액 행 추가
        //   _soCalcItemPrice 는 cart UI 가 사용하는 정확한 라인 가격 계산 (가벽 size/side/addon/PRO 모두 반영)
        if (typeof window._soCalcItemPrice === 'function') {
            try {
                var _trueLine = window._soCalcItemPrice(item) || 0;
                var _shipInLine = (item.shipping && typeof item.shipping.fee === 'number') ? item.shipping.fee : 0;
                _trueLine -= _shipInLine;
                if (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') {
                    if (_cr && _cr.JP) _trueLine = Math.round(_trueLine * _cr.JP);
                } else if (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') {
                    if (_cr && _cr.US) _trueLine = Math.round(_trueLine * _cr.US * 100) / 100;
                }
                var _renderedThisItem = totalAmt - _beforeItemAmt;
                var _missing = Math.round(_trueLine - _renderedThisItem);
                if (_missing > 100) {
                    var _missLabelTxt = (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') ? 'その他オプション'
                        : (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') ? 'Other options'
                        : '기타 옵션';
                    var _missLabel = '└ ' + _missLabelTxt;
                    var _missSplit = doc.splitTextToSize(_missLabel, nameColWidth - 4);
                    var _missH = Math.max(8, 4 + (_missSplit.length * 5));
                    curX = 15;
                    drawCell(doc, curX, y, cols[0], _missH, '', 'center'); curX += cols[0];
                    drawCell(doc, curX, y, cols[1], _missH, _missSplit, 'left', 8); curX += cols[1];
                    drawCell(doc, curX, y, cols[2], _missH, TEXT.opt_add, 'left', 8); curX += cols[2];
                    drawCell(doc, curX, y, cols[3], _missH, '1', 'center'); curX += cols[3];
                    drawCell(doc, curX, y, cols[4], _missH, formatCurrencyForPDF(_missing), 'right'); curX += cols[4];
                    drawCell(doc, curX, y, cols[5], _missH, formatCurrencyForPDF(_missing), 'right');
                    y += _missH;
                    if (y > 260) { doc.addPage(); y = 20; }
                    totalAmt += _missing;
                }
            } catch(e) { console.warn('[quote] _soCalcItemPrice 보정 실패:', e); }
        }

        // 2026-05-22: 이 항목(상품+옵션+받침)이 할인 비적용이면 그 합을 누적해 할인 base 에서 제외.
        if (_isAmountDiscExempt) nonDiscountableAmt += (totalAmt - _beforeItemAmt);
    });

    y += 5;
    // 배송비는 KRW로 전달되므로 현재 통화로 변환
    let shippingFee = orderInfo.shippingFee || 0;
    if (shippingFee > 0 && _cr) {
        if (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') {
            if (_cr.JP) shippingFee = Math.round(shippingFee * _cr.JP);
        } else if (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') {
            if (_cr.US) shippingFee = Math.round(shippingFee * _cr.US * 100) / 100;
        }
    }
    // 2026-05-22: 할인은 '할인 적용 대상(discountBase)' 에만 — 금액주문/원판 제외.
    //   기존엔 totalAmt 전체에 적용해 견적서 할인액이 결제(_soCalcCartTotal)보다 컸음.
    const _discountBase = Math.max(0, totalAmt - nonDiscountableAmt);
    const rateDiscountAmt = Math.round(_discountBase * discountRate);
    const afterRateDiscount = totalAmt - rateDiscountAmt;
    // 2026-10-29(#70): 결제액 고정 — ?quote= (매니저/대기 견적) 재로드 시 _soCalcItemPrice 재분배로
    //   라인 재구성이 어긋나 견적서 합계가 실제 결제액과 달라지던 버그. 신뢰 총액(authoritativeTotal, KRW)이
    //   전달되면 그걸 결제전 그랜드토탈(배송·상품할인 포함)로 보고 합계 고정 → 견적서=결제. 미전달 시 기존 로직.
    let _authTotal = (orderInfo && Number(orderInfo.authoritativeTotal) > 0) ? Number(orderInfo.authoritativeTotal) : 0;
    if (_authTotal > 0 && _cr) {
        if (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') { if (_cr.JP) _authTotal = Math.round(_authTotal * _cr.JP); }
        else if (CURRENT_LANG_CODE === 'us' || CURRENT_LANG_CODE === 'en') { if (_cr.US) _authTotal = Math.round(_authTotal * _cr.US * 100) / 100; }
    }
    // 2026-05-28: 예치금 사용액도 합계에서 차감 (이전엔 견적서에 반영 안됨)
    const finalAmt = (_authTotal > 0)
        ? (_authTotal - usedMileage - usedDeposit)   // authoritative 는 배송·상품할인 포함 → 지갑만 추가 차감
        : (afterRateDiscount - usedMileage - usedDeposit + shippingFee);

    // [수정] 부가세 계산 (일본 10%, 한국 10%)
    const vat = Math.floor(finalAmt / 11);
    const supply = finalAmt - vat;
    
    // 통화 기호 설정
    const _fmtSummary = (v) => formatCurrencyForPDF(v);

    const summaryX = 105;
    // [수정] 합계 라벨 다국어
    drawText(doc, TEXT.supply_price, summaryX, y+5, {align:'right'});
    drawText(doc, _fmtSummary(supply), 195, y+5, {align:'right'}); y+=6;

    drawText(doc, TEXT.vat, summaryX, y+5, {align:'right'});
    drawText(doc, _fmtSummary(vat), 195, y+5, {align:'right'}); y+=6;

    if (rateDiscountAmt > 0 && !_authTotal) {   // 2026-10-29(#70): authoritative 클램프 시 할인은 이미 포함 → 라인 생략(이중차감 방지)
        doc.setTextColor(255, 0, 0);
        drawText(doc, `${TEXT.discount} (${(discountRate*100).toFixed(0)}%) :`, summaryX, y+5, {align:'right'}, "#ff0000");
        drawText(doc, "-" + _fmtSummary(rateDiscountAmt), 195, y+5, {align:'right'}, "#ff0000"); y+=6;
    }
    if (usedMileage > 0) {
        doc.setTextColor(255, 0, 0);
        drawText(doc, TEXT.mileage, summaryX, y+5, {align:'right'}, "#ff0000");
        drawText(doc, "-" + usedMileage.toLocaleString() + " P", 195, y+5, {align:'right'}, "#ff0000"); y+=6;
    }
    // 2026-05-28: 예치금 사용액 표시 — PDF에도 결제창과 동일하게 차감 반영
    if (usedDeposit > 0) {
        doc.setTextColor(14, 116, 144);
        const depositLabel = CURRENT_LANG_CODE === 'ja' ? '預り金使用 :' : CURRENT_LANG_CODE === 'us' ? 'Deposit used :' : '예치금 사용 :';
        drawText(doc, depositLabel, summaryX, y+5, {align:'right'}, "#0e7490");
        drawText(doc, "-" + _fmtSummary(usedDeposit), 195, y+5, {align:'right'}, "#0e7490"); y+=6;
    }
    if (shippingFee > 0 && !_authTotal) {   // 2026-10-29(#70): authoritative 클램프 시 배송비는 합계에 이미 포함 → 별도 '+' 라인 생략
        doc.setTextColor(0, 0, 0);
        const shippingLabel = CURRENT_LANG_CODE === 'ja' ? '配送料 :' : CURRENT_LANG_CODE === 'us' ? 'Shipping fee :' : '배송비 :';
        drawText(doc, shippingLabel, summaryX, y+5, {align:'right'});
        drawText(doc, "+" + _fmtSummary(shippingFee), 195, y+5, {align:'right'}); y+=6;
    }
    y += 2; doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(summaryX-20, y, 195, y); y += 8;

    // 합계 금액 (다국어 라벨)
    drawText(doc, TEXT.total_amount, summaryX, y, {align:'right', weight:'bold'});
    doc.setFontSize(14);
    drawText(doc, _fmtSummary(finalAmt), 195, y, {align:'right', weight:'bold'}, "#1a237e"); 

    // 결제 수단 표기
    if (title.includes(TEXT.receipt_title) || title.includes(TEXT.statement_title)) {
        y += 8;
        doc.setFontSize(10);
        let methodLabel = TEXT.payment_card;
        
        if (orderInfo.payMethod === 'bank') methodLabel = `${TEXT.payment_bank} (${orderInfo.depositor || ''})`;
        else if (orderInfo.payMethod === 'deposit') methodLabel = TEXT.payment_deposit;
        
        doc.setTextColor(100, 100, 100); 
        drawText(doc, `[${methodLabel}]`, summaryX, y, {align:'right'});
        drawText(doc, _fmtSummary(finalAmt), 195, y, {align:'right'});
        doc.setTextColor(0, 0, 0); 
    }

    doc.setFontSize(10);
    // [수정] 하단 청구 메시지 다국어
    drawText(doc, TEXT.footer_claim, 105, 250, {align:'center'});

    // 결제 방식 하단 표시 (중복 표시)
    let paymentText = "";
    if (orderInfo.payMethod === 'card') paymentText = TEXT.payment_card;
    else if (orderInfo.payMethod === 'bank') paymentText = `${TEXT.payment_bank} (${orderInfo.depositor || ''})`;
    else if (orderInfo.payMethod === 'deposit') paymentText = TEXT.payment_deposit;

    if (paymentText) {
        doc.setFontSize(9); 
        doc.setTextColor(80, 80, 80); 
        drawText(doc, paymentText, 105, 256, {align:'center'});
        doc.setTextColor(0, 0, 0); 
    }

    doc.setFontSize(10);
    drawText(doc, new Date().toLocaleDateString(), 105, 262, {align:'center'}); 
    
    return doc.output('blob');
}

// [추가] PDF용 통화 포맷 함수 (이게 꼭 있어야 합니다)
function formatCurrencyForPDF(val) {
    const num = Number(val) || 0;
    if (CURRENT_LANG_CODE === 'ja' || CURRENT_LANG_CODE === 'jp') return '¥' + Math.floor(num).toLocaleString();
    if (CURRENT_LANG_CODE === 'us') return '$' + Math.round(num).toLocaleString();
    if (CURRENT_LANG_CODE === 'zh' || CURRENT_LANG_CODE === 'cn') return '¥' + Math.round(num).toLocaleString();
    if (CURRENT_LANG_CODE === 'ar') return '$' + Math.round(num).toLocaleString();
    if (CURRENT_LANG_CODE === 'es' || CURRENT_LANG_CODE === 'de' || CURRENT_LANG_CODE === 'fr') return '€' + num.toFixed(2);
    return num.toLocaleString();
}

// 4. 작업지시서 (Order Sheet)
export async function generateOrderSheetPDF(orderInfo, cartItems) {
    if (!window.jspdf && window.loadEditorLibraries) await window.loadEditorLibraries();
    if (!window.jspdf) { showToast(window.t('msg_loading', "Loading PDF library..."), "warn"); return; }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    await loadPdfFonts(doc); 

    for (let i = 0; i < cartItems.length; i++) {
        const item = cartItems[i];
        if (!item.product) continue;

        // ★ jsonUrl에서 페이지 데이터 복원 (로컬 pages/json이 비어있는 경우)
        let itemPages = (item.pages && item.pages.length > 0) ? item.pages : (item.json ? [item.json] : []);
        if (itemPages.length === 0 && item.jsonUrl) {
            try {
                const resp = await fetch(item.jsonUrl);
                const jsonData = await resp.json();
                if (jsonData.pages && jsonData.pages.length > 0) {
                    itemPages = jsonData.pages;
                } else if (jsonData.main) {
                    itemPages = [jsonData.main];
                }
            } catch(e) { console.warn('jsonUrl 로드 실패:', e); }
        }
        const loopCount = itemPages.length > 0 ? itemPages.length : 1;

        for (let p = 0; p < loopCount; p++) {
            if (i > 0 || p > 0) doc.addPage();
        
            const NAVY_CMYK = "#1a237e"; 
            const [c,m,yk,k] = hexToCMYK(NAVY_CMYK);
            doc.setFillColor(c,m,yk,k); doc.rect(0, 0, 210, 20, 'F');
            doc.setTextColor(0,0,0,0); doc.setFontSize(22); 
            drawText(doc, TEXT.ordersheet_title, 105, 14, { align: 'center', weight: 'bold' }, "#ffffff");
            
            const startY = 30; const boxH = 50;
            doc.setTextColor(0,0,0,1); doc.setDrawColor(0); doc.setLineWidth(0.4);
            doc.rect(15, startY, 180, boxH); 

            doc.setFontSize(10); 
            let curY = startY + 8;
            drawText(doc, `${TEXT.ordersheet_order_no} :  ${orderInfo.id || '-'}`, 20, curY, {weight:'bold'});
            drawText(doc, `${TEXT.ordersheet_date} :  ${new Date().toLocaleDateString()}`, 80, curY);
            doc.setDrawColor(200); doc.setLineWidth(0.1); doc.line(20, curY + 3, 130, curY + 3); curY += 8; 
            doc.setFontSize(11);
            drawText(doc, `${TEXT.ordersheet_customer} :  ${orderInfo.manager || '-'}`, 20, curY); curY += 6;
            drawText(doc, `${TEXT.ordersheet_phone} :  ${orderInfo.phone || '-'}`, 20, curY); curY += 6;
            drawText(doc, `${TEXT.ordersheet_address} :`, 20, curY); doc.setFontSize(10);
            drawText(doc, `${orderInfo.address || '-'}`, 45, curY, {maxWidth: 90}); curY += 10;
            doc.setFontSize(11);
            drawText(doc, `${TEXT.ordersheet_request} :`, 20, curY);
            drawText(doc, `${orderInfo.note || TEXT.ordersheet_none}`, 45, curY, {maxWidth: 130, weight:'bold'}, "#1d4ed8");

            let dateStr = TEXT.ordersheet_unspecified;
            if (orderInfo.date) {
                const parts = orderInfo.date.split('-');
                if(parts.length === 3) dateStr = `${parts[1]}.${parts[2]}`;
                else dateStr = orderInfo.date;
            }
            doc.setFontSize(12);
            drawText(doc, TEXT.ordersheet_delivery_date, 165, startY + 12, {align:'center', weight:'bold'}, "#ff0000");
            doc.setFontSize(42); 
            drawText(doc, dateStr, 165, startY + 32, {align:'center', weight:'bold'}, "#ff0000");
            doc.setDrawColor(255, 0, 0); doc.setLineWidth(0.5); doc.roundedRect(135, startY + 5, 55, 35, 3, 3); 

            const staffY = startY + boxH + 5; 
            doc.setFillColor(255, 247, 237); doc.setDrawColor(249, 115, 22); doc.setLineWidth(0.3);
            doc.rect(15, staffY, 180, 14, 'FD'); 
            doc.setTextColor(194, 65, 12); doc.setFontSize(10);
            drawText(doc, `배송책임자 : 서용규 (010-8272-3017)   |   제작책임자 : 변지웅 (010-5512-5366)`, 105, staffY + 8.5, {align:'center', weight:'bold'}, "#c2410c");

            if (window.QRCode) {
                try {
                    let optionText = TEXT.opt_default;
                    if (item.selectedAddons && Object.keys(item.selectedAddons).length > 0) {
                        const optNames = [];
                        Object.values(item.selectedAddons).forEach(code => {
                            const add = ADDON_DB[code];
                            optNames.push(add ? (add.display_name || add.name) : code.replace(/_/g, ' '));
                        });
                        if(optNames.length > 0) optionText = optNames.join(", ");
                    }
                    const qrContent = `[주문정보]\n고객: ${orderInfo.manager}\n전화: ${orderInfo.phone}\n주소: ${orderInfo.address}\n제품: ${item.product.name}\n옵션: ${optionText}`;
                    const qrUrl = await window.QRCode.toDataURL(qrContent, { margin: 0, width: 300 });
                    doc.addImage(qrUrl, 'PNG', 182, staffY + 1, 12, 12);
                } catch (e) {}
            }

            const prodY = staffY + 20;
            doc.setFillColor(240, 240, 240); doc.setDrawColor(0); doc.setLineWidth(0.1);
            doc.rect(15, prodY, 180, 10, 'FD');
            doc.setTextColor(0); doc.setFontSize(11);
            drawText(doc, TEXT.ordersheet_prod_spec, 20, prodY + 7, {weight:'bold'});
            drawText(doc, `${TEXT.ordersheet_qty_label}: ${item.qty}${TEXT.ordersheet_qty_unit}`, 185, prodY + 7, {align:'right', weight:'bold', fontSize:12}, "#ff0000");

            const infoY = prodY + 18; doc.setFontSize(16);
            const _pageLabel = loopCount > 1 ? ` [${p + 1}/${loopCount}]` : '';
            drawText(doc, `${item.product.name}${_pageLabel}`, 20, infoY, {weight:'bold'});
            doc.setFontSize(11); let optY = infoY + 8;
            // ★ 페이지별 보드 사이즈 추출 (가벽 등 멀티페이지)
            let _wMm2 = item.product.w_mm || item.product.width_mm || 0;
            let _hMm2 = item.product.h_mm || item.product.height_mm || 0;
            const _curPageJson = itemPages[p];
            if (_curPageJson && _curPageJson.objects) {
                const _brd = _curPageJson.objects.find(o => o.isBoard);
                if (_brd) {
                    const _mmScale = 3.7795;
                    _wMm2 = Math.round((_brd.width * (_brd.scaleX || 1)) / _mmScale);
                    _hMm2 = Math.round((_brd.height * (_brd.scaleY || 1)) / _mmScale);
                }
            }
            if (_wMm2 && _hMm2) {
                drawText(doc, `${TEXT.ordersheet_size || '사이즈'} : ${Math.round(_wMm2)} x ${Math.round(_hMm2)} mm`, 25, optY, {}, "#555555");
                optY += 6;
            }
            // ★ 벽면 상세 (허니콤 가벽)
            const _wpl2 = item._wallPanels || (item.product && item.product._wallPanels) || null;
            if (_wpl2 && _wpl2.length > 0) {
                drawText(doc, `벽면 구성 (${_wpl2.length}벽면, 총 ${item.product._wallTotalPanels || ''}칸)`, 25, optY, {weight:'bold'}, "#6366f1"); optY += 6;
                _wpl2.forEach((wp, wi) => {
                    const wArea = ((wp.w * wp.h) / 1000000).toFixed(1);
                    const sideLabel = wp.side === 2 ? '양면' : '단면';
                    drawText(doc, `  벽면${wi+1}: ${wp.w/1000}m × ${wp.h/1000}m (${wArea}㎡) - ${sideLabel}`, 30, optY, {}, "#333333"); optY += 5;
                });
                if (item.product._wallDiscountRate > 0) {
                    drawText(doc, `  할인: ${Math.round(item.product._wallDiscountRate*100)}% 적용`, 30, optY, {weight:'bold'}, "#ef4444"); optY += 6;
                }
                optY += 2;
            }

            // ★ 제품 타입 (패브릭/캔버스/티셔츠 등)
            const _typeNames = { fabric:'패브릭인쇄', canvas:'캔버스액자', paper:'종이포스터', acrylic:'아크릴액자', blind:'롤블라인드', mug:'머그컵', tshirt:'티셔츠인쇄', sticker:'스티커', cushion:'쿠션', keyring:'키링' };
            const _aType = item.product?._artworkType;
            if (_aType && _typeNames[_aType]) {
                drawText(doc, `• 제품종류: ${_typeNames[_aType]}`, 25, optY, {weight:'bold'}, "#4f46e5"); optY += 6;
            }
            // ★ 티셔츠 색상/사이즈
            if (item.product?._tshirtColorName) {
                drawText(doc, `• 티셔츠 컬러: ${item.product._tshirtColorName}`, 25, optY); optY += 6;
            }
            if (item.product?._tshirtSize) {
                drawText(doc, `• 티셔츠 사이즈: ${item.product._tshirtSize}`, 25, optY); optY += 6;
            }
            // ★ 블라인드 방향
            if (item.product?._blindSide) {
                const sideLabel = item.product._blindSide === 'left' ? '좌측' : '우측';
                drawText(doc, `• 내림손잡이: ${sideLabel}`, 25, optY); optY += 6;
            }
            // ★ 선택된 추가 옵션
            if (item.selectedAddons && Object.keys(item.selectedAddons).length > 0) {
                Object.entries(item.selectedAddons).forEach(([key, code]) => {
                    const add = ADDON_DB[code];
                    const addonName = add ? (add.display_name || add.name) : code.replace(/_/g, ' ');
                    const qty = (item.addonQuantities && item.addonQuantities[code]) || 1;
                    drawText(doc, `• ${addonName} (x${qty})`, 25, optY); optY += 6;
                });
            } else if (!_aType) {
                drawText(doc, "• " + TEXT.opt_default, 25, optY); optY += 6;
            }

            const imgBoxY = optY + 5; const footerY = 255; const imgBoxH = footerY - imgBoxY - 5; 
            doc.setDrawColor(0); doc.setLineWidth(0.2); doc.rect(15, imgBoxY, 180, imgBoxH); 
            const pageLabel = loopCount > 1 ? ` (${TEXT.ordersheet_page_label} ${p + 1} / ${loopCount})` : "";
            drawText(doc, `< ${TEXT.ordersheet_design_preview}${pageLabel} >`, 105, imgBoxY - 2, {align:'center', size:9, color:"#888888"});

            let imgData = null;

            // ★ [1순위] 썸네일 사용 (단일 페이지일 때만 — 멀티페이지는 JSON에서 각각 렌더링)
            if (p === 0 && loopCount <= 1 && item.thumb) {
                try { imgData = await getSafeImageDataUrl(item.thumb); } catch(e) {}
            }

            // ★ [2순위] 썸네일 없으면 JSON에서 렌더링 시도
            if (!imgData && item.type === 'design' && itemPages.length > 0 && itemPages[p]) {
                try {
                    const tempEl = document.createElement('canvas');
                    const tempCvs = new fabric.StaticCanvas(tempEl);
                    tempCvs.setWidth(item.width || 800); tempCvs.setHeight(item.height || 800);

                    const _pJson = { ...itemPages[p] };
                    if (_pJson.objects) _pJson.objects = _pJson.objects.filter(o => !o.isMockup && !o.excludeFromExport);

                    await new Promise(r => {
                        tempCvs.loadFromJSON(_pJson, () => {
                            tempCvs.setBackgroundColor('#ffffff', () => {});
                            tempCvs.renderAll();
                            setTimeout(r, 500);
                        });
                    });

                    const board = tempCvs.getObjects().find(o => o.isBoard);
                    let cx = 0, cy = 0, cw = tempCvs.width, ch = tempCvs.height;
                    if(board) { cx = board.left; cy = board.top; cw = board.width * board.scaleX; ch = board.height * board.scaleY; }

                    imgData = tempCvs.toDataURL({ format: 'jpeg', quality: 0.9, multiplier: 1, left: cx, top: cy, width: cw, height: ch });
                    tempCvs.dispose();
                } catch(e) {}
            }

            // ★ [3순위] 원본 이미지 URL (썸네일 실패 시에도 시도)
            if (!imgData && p === 0) {
                let targetUrl = null;
                if (item.originalUrl) targetUrl = item.originalUrl;
                else if (item.uploadedFiles && item.uploadedFiles[0] && item.uploadedFiles[0].originalUrl) targetUrl = item.uploadedFiles[0].originalUrl;
                if (targetUrl) imgData = await getSafeImageDataUrl(targetUrl);
            }
            // ★ [4순위] 칼선 이미지 (키링 등)
            if (!imgData && p === 0 && item.uploadedFiles && item.uploadedFiles[0]) {
                const cutUrl = item.uploadedFiles[0].cutlineUrl || item.uploadedFiles[0].thumb;
                if (cutUrl) imgData = await getSafeImageDataUrl(cutUrl);
            }

            if (imgData) {
                try {
                    let format = 'PNG'; if (imgData.startsWith('data:image/jpeg')) format = 'JPEG';
                    const imgProps = doc.getImageProperties(imgData);
                    const innerW = 176; const innerH = imgBoxH - 4;
                    let w = innerW; let h = (imgProps.height * w) / imgProps.width;
                    if (h > innerH) { h = innerH; w = (imgProps.width * h) / imgProps.height; }
                    const imgX = 105 - (w / 2); const imgY = imgBoxY + (imgBoxH / 2) - (h / 2);
                    doc.addImage(imgData, format, imgX, imgY, w, h);
                } catch (err) {}
            } else {
                drawText(doc, TEXT.ordersheet_no_image, 105, imgBoxY + (imgBoxH/2), {align:'center'});
            }

            doc.setDrawColor(0); doc.setLineWidth(0.1);
            const signBoxW = 180; const signBoxH = 25; doc.rect(15, footerY, signBoxW, signBoxH);
            const colW = signBoxW / 3;
            doc.line(15, footerY + 8, 15 + signBoxW, footerY + 8); 
            doc.line(15 + colW, footerY, 15 + colW, footerY + signBoxH); 
            doc.line(15 + colW*2, footerY, 15 + colW*2, footerY + signBoxH); 
            doc.setFontSize(10);
            drawText(doc, TEXT.staff_make, 15 + colW/2, footerY+5.5, {align:'center'});
            drawText(doc, TEXT.staff_check, 15 + colW*1.5, footerY+5.5, {align:'center'});
            drawText(doc, TEXT.staff_ship, 15 + colW*2.5, footerY+5.5, {align:'center'});
            doc.setFontSize(8); drawText(doc, "Generated by Chameleon Printing System", 105, 292, { align: 'center' }, "#888888");
        } 
    } 
    return doc.output('blob');
}