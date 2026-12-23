import {describe,it,expect} from "vitest";
import {validateDocxArchive,extractDocumentText} from "./document-extract";
describe("document extraction",()=>{it("rejects malformed archives",()=>expect(()=>validateDocxArchive(new Uint8Array(30))).toThrow());it("extracts UTF-8 text",async()=>expect(await extractDocumentText(new File(["sample"],"sample.txt"))).toBe("sample"));it("rejects fake PDFs",async()=>await expect(extractDocumentText(new File(["not pdf"],"fake.pdf"))).rejects.toThrow("invalid_pdf"));});
