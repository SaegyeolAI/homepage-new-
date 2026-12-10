// 화면 언어 (명세 HP-FE-05 FL-2). NavContext 처럼 App 이 내려 주는 전역 UI 상태입니다. URL 에는 넣지 않습니다(FL-4).
import { createContext, useContext } from "react";
import { copyFor } from "../content/copy.js";

export const LangContext = createContext("ko");
export const useLangValue = () => useContext(LangContext);
// 지금 언어의 화면 글자 묶음 (copy.js COPY.ko | COPY.en)
export const useCopy = () => copyFor(useContext(LangContext));
