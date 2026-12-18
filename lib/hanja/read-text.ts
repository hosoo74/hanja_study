import "server-only";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { MAX_FILE_BYTES } from "./extract";

/** 사용자에게 그대로 보여줘도 되는 오류 */
export class UserInputError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // 윈도우 메모장 등에서 저장한 한국어 TXT(CP949)
    return new TextDecoder("euc-kr").decode(bytes);
  }
}

/** 업로드된 파일에서 텍스트를 뽑는다. 파일은 저장하지 않고 메모리에서만 쓴다. */
export async function readTextFromFile(file: File): Promise<string> {
  if (file.size === 0) {
    throw new UserInputError("빈 파일입니다.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UserInputError(
      `파일이 너무 큽니다. ${MAX_FILE_BYTES / 1024 / 1024}MB 이하만 올릴 수 있어요.`,
      413,
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  switch (extensionOf(file.name)) {
    case "txt":
      return decodeText(bytes);
    case "docx": {
      try {
        const { value } = await mammoth.extractRawText({
          buffer: Buffer.from(bytes),
        });
        return value;
      } catch (e) {
        console.error("DOCX 읽기 실패", e);
        throw new UserInputError("DOCX 파일을 읽지 못했습니다.");
      }
    }
    case "pdf": {
      const parser = new PDFParse({ data: bytes });
      try {
        const { text } = await parser.getText();
        return text;
      } catch (e) {
        console.error("PDF 읽기 실패", e);
        throw new UserInputError("PDF 파일을 읽지 못했습니다.");
      } finally {
        await parser.destroy();
      }
    }
    default:
      throw new UserInputError(
        "TXT, DOCX, PDF 파일만 올릴 수 있어요. (이미지·스캔 PDF는 지원하지 않습니다)",
      );
  }
}
