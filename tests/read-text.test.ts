import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";
import { MAX_FILE_BYTES } from "@/lib/hanja/extract";
import { UserInputError, readTextFromFile } from "@/lib/hanja/read-text";

// 오류 경로에서 찍는 console.error 로그를 테스트 출력에서 숨긴다
vi.spyOn(console, "error").mockImplementation(() => {});

const file = (data: BlobPart, name: string) => new File([data], name);

/** 본문 한 문단만 있는 최소 DOCX를 만든다 */
async function makeDocx(text: string) {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}

/** 영문 한 줄이 들어 있는 최소 텍스트 PDF를 만든다 (xref 오프셋 직접 계산) */
function makePdf(text: string) {
  const stream = `BT /F1 24 Tf 72 700 Td (${text}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

async function expectUserError(p: Promise<unknown>, status?: number) {
  const err = await p.then(
    () => null,
    (e) => e,
  );
  expect(err).toBeInstanceOf(UserInputError);
  if (status) expect((err as UserInputError).status).toBe(status);
  return err as UserInputError;
}

describe("readTextFromFile — 공통 검사", () => {
  it("빈 파일은 오류", async () => {
    await expectUserError(readTextFromFile(file("", "a.txt")), 400);
  });

  it("용량 초과는 413", async () => {
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    await expectUserError(readTextFromFile(file(big, "a.txt")), 413);
  });

  it("지원하지 않는 확장자는 오류", async () => {
    await expectUserError(readTextFromFile(file("x", "a.png")), 400);
    await expectUserError(readTextFromFile(file("x", "a.pptx")), 400);
    await expectUserError(readTextFromFile(file("x", "noext")), 400);
  });

  it("확장자 대소문자를 가리지 않는다", async () => {
    expect(await readTextFromFile(file("漢字", "A.TXT"))).toBe("漢字");
  });
});

describe("readTextFromFile — TXT", () => {
  it("UTF-8 텍스트를 읽는다", async () => {
    expect(await readTextFromFile(file("學問 한글 abc", "a.txt"))).toBe(
      "學問 한글 abc",
    );
  });

  it("UTF-8이 아니면 CP949(EUC-KR)로 읽는다", async () => {
    // "한글"의 CP949 바이트
    const bytes = new Uint8Array([0xc7, 0xd1, 0xb1, 0xdb]);
    expect(() =>
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    ).toThrow();
    expect(await readTextFromFile(file(bytes, "a.txt"))).toBe("한글");
  });
});

describe("readTextFromFile — DOCX", () => {
  it("본문 텍스트를 읽는다", async () => {
    const docx = await makeDocx("學問은 즐겁다");
    expect(await readTextFromFile(file(docx as BlobPart, "a.docx"))).toContain(
      "學問은 즐겁다",
    );
  });

  it("깨진 DOCX는 사용자 오류로 바꾼다", async () => {
    await expectUserError(
      readTextFromFile(file("not a zip", "a.docx")),
      400,
    );
  });
});

describe("readTextFromFile — PDF", () => {
  it("텍스트 PDF에서 글자를 읽는다", async () => {
    const text = await readTextFromFile(
      file(makePdf("Hello PDF") as BlobPart, "a.pdf"),
    );
    expect(text).toContain("Hello PDF");
  });

  it("깨진 PDF는 사용자 오류로 바꾼다", async () => {
    await expectUserError(readTextFromFile(file("not a pdf", "a.pdf")), 400);
  });
});
