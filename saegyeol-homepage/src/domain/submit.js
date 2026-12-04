// 양식 전송 훅 (명세 6장). 요청 모양은 지금 코드와 같습니다(P-01, P-08): POST, body FormData.
// 서버 원문 비노출(N-2): 응답 본문의 error 값은 읽지 않습니다. 상태 코드로만 결과 종류를 고릅니다.
import { useCallback, useRef } from "react";

// 결과 종류: "ok" | "rate" | "error"
export async function postForm(path, formData) {
  let res;
  try {
    res = await fetch(path, { method: "POST", body: formData });
  } catch {
    return "error"; // 네트워크 끊김
  }
  if (res.status === 429) return "rate";
  if (!res.ok) return "error"; // 400, 403, 405, 413, 500, 그 밖
  try {
    await res.json(); // 지금 코드처럼 JSON 응답일 때만 성공. 내용은 화면에 쓰지 않음
    return "ok";
  } catch {
    return "error"; // JSON 이 아닌 응답
  }
}

// 전송 중 중복 요청을 막는 잠금 (두 번 눌러도 요청 1건)
export function useSubmitLock() {
  const busy = useRef(false);
  return useCallback(async (fn) => {
    if (busy.current) return null;
    busy.current = true;
    try {
      return await fn();
    } finally {
      busy.current = false;
    }
  }, []);
}
