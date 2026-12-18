// 글에서 한자만 골라내는 함수. 파일 업로드와 직접 입력이 모두 이 함수를 쓴다.

/** 직접 입력 글자 수 제한 */
export const MAX_TEXT_CHARS = 50_000;
/** 업로드 파일 크기 제한 (Render 무료 서버 메모리 보호) */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** 학습방 하나에 담을 수 있는 한자 수 */
export const MAX_HANJA_PER_ROOM = 5_000;

/**
 * 한자만 뽑아 중복을 없앤다 (처음 나온 순서 유지).
 * - 한글·영문·숫자·기호·공백은 버린다.
 * - NFC 정규화로 호환 한자(예: 金 U+F90A)를 일반 한자로 바꾼 뒤 센다.
 * - 々, 〇 같은 기호는 한자가 아니므로 제외한다 (Unified_Ideograph만 허용).
 */
export function extractHanja(text: string): string[] {
  const found = text.normalize("NFC").match(/\p{Unified_Ideograph}/gu) ?? [];
  return [...new Set(found)];
}
