import type orderId from "./order-id";
import type { Messages } from "./id";

/** 주문 상태 페이지 사전 — 한국어. */
const orderKo = {
  metaTitle: "주문 {invoice}",
  invoice: "인보이스",
  payBefore: "결제 기한",
  autoUpdate: "이 페이지는 자동으로 업데이트됩니다.",
  steps: {
    waiting: "결제 대기",
    paid: "결제 완료",
    processing: "처리 중",
    done: "완료",
  },
  processingNotes: ["게임 서버에 연결하는 중…", "계정으로 상품을 보내는 중…"],
  branch: {
    ON_HOLD: {
      title: "결제 확인을 위해 보류됨",
      message: "결제 금액이 주문 총액과 다릅니다. 담당 팀이 이 주문을 확인하고 있습니다.",
    },
    EXPIRED: {
      title: "결제 시간 만료",
      message: "결제 기한이 지났습니다. 다시 결제를 눌러 새 청구서를 받으세요.",
    },
    CANCELLED: {
      title: "주문 취소됨",
      message: "이 결제 수단으로 청구를 만들 수 없습니다. 다른 수단을 사용해 주세요.",
    },
    FAILED: {
      title: "지급 실패",
      message:
        "대상 계정으로 상품을 지급하지 못했습니다. 확인 및 환불 처리를 위해 고객센터에 문의하세요.",
      invalidTarget:
        "공급사가 대상 계정 ID 또는 서버를 거부했습니다. 계정 ID를 확인한 뒤 고객센터에 문의하세요.",
    },
    REFUNDED: {
      title: "환불됨",
      message: "결제 금액이 환불되었습니다.",
    },
  },
  paid: {
    title: "결제 완료",
    message: "결제가 확인되어 지급 대기열에 등록되었습니다.",
  },
  gameLogin: {
    title: "관리자에게 로그인 정보 보내기",
    message:
      "이 주문은 게임 계정 로그인이 필요합니다. 처리할 수 있도록 주문 번호와 함께 WhatsApp으로 로그인 정보를 보내 주세요. 다른 번호로는 보내지 마세요.",
    button: "WhatsApp으로 보내기",
    noNumber: "관리자 WhatsApp 번호가 아직 없습니다. 페이지 하단의 연락처로 문의해 주세요.",
    waText: "안녕하세요, 주문 {invoice} ({item})의 로그인 정보를 보내려고 합니다.",
  },
  manualQueue: {
    title: "담당 팀이 처리 중",
    message: "결제가 확인되었습니다. 담당 팀이 대기 순서대로 이 상품을 직접 처리합니다.",
    position: "대기 #{pos}",
    slaLabel: "완료 목표 시간 (SLA)",
    timeline: "주문 진행 상황",
  },
  timeline: {
    PAID: "결제 완료",
    FULFILL_STARTED: "공급사로 전송됨",
    FULFILL_RETRY: "지급 재시도 중",
    FULFILL_FAILED: "지급 실패",
    FULFILL_SUCCESS: "상품 지급 완료",
    MANUAL_QUEUED: "수동 처리 대기열에 등록",
    MANUAL_TASK_UPDATED: "담당자가 처리 중",
    MANUAL_ON_HOLD: "일시 보류",
    MANUAL_SUCCESS: "수동 처리 완료",
    MANUAL_FAILED: "수동 처리 실패",
    FULFILL_TIMEOUT_ALERT: "공급사 확인 대기 중",
    OTHER: "상태 업데이트",
  },
  success: {
    badge: "거래 성공",
    title: "완료! 상품이 지급되었습니다",
    message: "대상 계정으로 상품을 보냈습니다.",
    itemLabel: "받은 아이템",
    pointsLabel: "적립 포인트",
    completedAt: "완료 시각 {time}",
    serialLabel: "시리얼 / 참조 번호",
    proofLabel: "지급 증빙",
    proofAlt: "주문 완료 증빙",
    buyAgain: "다시 구매",
  },
  qris: {
    scan: "전자지갑 또는 모바일 뱅킹 앱으로 스캔하세요. 정확한 금액을 결제하세요.",
    download: "QR 다운로드",
  },
  va: {
    number: "가상계좌 번호",
    title: "가상계좌 결제 방법",
    mbanking: "모바일 뱅킹",
    mbankingSteps: [
      "모바일 뱅킹 앱에서 이체 / 가상계좌 메뉴를 여세요.",
      "위의 가상계좌 번호를 입력하고 받는 사람이 Maple TopUp인지 확인하세요.",
      "금액을 확인한 뒤 PIN으로 승인하세요.",
    ],
    atm: "ATM",
    atmSteps: [
      "기타 거래 › 이체 › 가상계좌를 선택하세요.",
      "위의 가상계좌 번호를 입력하고 결제를 확인하세요.",
    ],
  },
  ewallet: {
    openApp: "{method} 앱 열기",
    note: "또는 {method} 앱으로 이 패널 옆의 QR 코드를 스캔하세요.",
  },
  retail: {
    codeLabel: "결제 코드",
    note: "만료되기 전에 위의 결제 코드를 계산원에게 보여 주세요.",
  },
  details: {
    title: "주문 상세",
    game: "게임",
    product: "상품",
    account: "계정",
    method: "결제 수단",
    subtotal: "소계",
    fee: "수수료",
    discount: "할인",
    pointsDiscount: "포인트 할인",
    total: "합계",
  },
  reorder: "다시 주문",
  repay: {
    cta: "다시 결제",
    sending: "새 청구서를 만드는 중…",
    note: "새 청구서는 같은 상품, 계정, 결제 수단을 현재 가격으로 사용합니다.",
    error: '새 청구서를 만들 수 없습니다. "다시 주문하기"를 이용해 주세요.',
  },
  contactCs: "고객센터 문의",
  sandbox: {
    badge: "테스트 모드",
    title: "샌드박스 결제 시뮬레이션",
    hint: "개발 환경 전용. 서명된 웹훅을 서버로 보냅니다.",
    payExact: "결제 시뮬레이션",
    payMismatch: "금액 불일치 (ON_HOLD)",
    expire: "만료 처리",
    fulfillTitle: "샌드박스 공급사 시뮬레이션",
    fulfillHint: "개발 환경에서 아웃박스 전송 또는 서명된 공급사 콜백을 실행합니다.",
    dispatchNow: "지금 지급 실행",
    callbackSuccess: "공급사 콜백 SUCCESS",
    callbackFail: "공급사 콜백 FAILED",
    sending: "전송 중…",
    error: "시뮬레이션에 실패했습니다.",
  },
  review: {
    submittedTitle: "리뷰가 게시되었습니다",
    title: "리뷰 작성",
    subtitle: "다른 구매자를 위해 이용 경험을 공유해 주세요.",
    ratingLabel: "별점 선택",
    starAria: "별 {n}개",
    placeholder: "짧은 후기를 작성하세요 (최대 300자)…",
    submit: "리뷰 등록",
    submitting: "등록 중…",
    alreadyReviewed: "이미 리뷰를 작성한 주문입니다.",
    error: "리뷰를 저장하지 못했습니다. 다시 시도하세요.",
  },
} satisfies Record<keyof typeof orderId, unknown> & Messages["order"];

export default orderKo;
