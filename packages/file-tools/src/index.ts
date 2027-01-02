export type JsonMode = "pretty" | "minify";

export interface JsonResult {
  ok: boolean;
  text: string;
  error: string;
}

export function transformJson(input: string, mode: JsonMode): JsonResult {
  if (input.trim() === "") return { ok: true, text: "", error: "" };
  try {
    const data: unknown = JSON.parse(input);
    const text = mode === "pretty" ? JSON.stringify(data, null, 2) : JSON.stringify(data);
    return { ok: true, text, error: "" };
  } catch (error) {
    return { ok: false, text: "", error: error instanceof Error ? error.message : String(error) };
  }
}

export type CodecMode = "base64-encode" | "base64-decode" | "url-encode" | "url-decode";

export interface CodecResult {
  ok: boolean;
  text: string;
  error: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export function encodeBase64(text: string): string {
  const bytes = encoder.encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(text: string): string {
  const binary = atob(text.trim());
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return decoder.decode(bytes);
}

export function runCodec(input: string, mode: CodecMode): CodecResult {
  if (input === "") return { ok: true, text: "", error: "" };
  try {
    switch (mode) {
      case "base64-encode":
        return { ok: true, text: encodeBase64(input), error: "" };
      case "base64-decode":
        return { ok: true, text: decodeBase64(input), error: "" };
      case "url-encode":
        return { ok: true, text: encodeURIComponent(input), error: "" };
      case "url-decode":
        return { ok: true, text: decodeURIComponent(input), error: "" };
    }
  } catch (error) {
    return { ok: false, text: "", error: error instanceof Error ? error.message : String(error) };
  }
}

export { diffLines, testRegex, type DiffLine, type DiffLineType, type RegexHit } from "./text-ops";
export { hashBytes, hashText, type HashResult } from "./hash";
export {
  dateToUnixSeconds,
  parseLocalInputValue,
  toLocalInputValue,
  unixToDate,
} from "./timestamp";
export {
  createUlid,
  generatePassword,
  generateUuids,
  PASSWORD_SETS,
  type PasswordCharset,
  type PasswordOptions,
} from "./generate";
export {
  convertBytes,
  convertRadix,
  BYTE_UNITS,
  type ByteUnit,
  type Radix,
  type RadixValues,
} from "./encoding";
export { parseHexColor, rgbToHex, rgbToHsl, type HexColor, type Rgb } from "./color";
export {
  aesDecrypt,
  aesEncrypt,
  decodeBase32,
  encodeBase32,
  hmacHex,
  randomTotpSecret,
  totpCode,
  totpRemain,
  totpUri,
  type HmacAlgorithm,
} from "./crypto";
export { binaryToText, textToBinary } from "./encoding";
export { lookupMime, MIME_ROWS, type MimeRow } from "./mime";
export { colorHarmony, hslToHex, type ColorHarmony } from "./color";
export { buildMailto, decodeSafelink, stripTracking } from "./link";
export { randomToken, type TokenKind } from "./generate";
export { buildVcard } from "./vcard";
export {
  bitsValue,
  chmodOctal,
  chmodSymbolic,
  drawOne,
  flipCoin,
  fontUnits,
  octalToChmod,
  parseUrlParts,
  randomColors,
  randomInt,
  randomInts,
  rollDice,
  valueToBits,
  type FontFrom,
  type FontUnitsResult,
  type RwBits,
  type UrlParts,
} from "./web-dev";
export { domainToAscii, domainToUnicode, punycodeDecode, punycodeEncode } from "./punycode";
export { DEFAULT_MASK_TYPES, maskText, type MaskTypes } from "./text-mask";
export { lookupMacVendor, normalizeMac, ouiCount } from "./mac-oui";
export { decodeOidValue, derToPem, pemToDer, readCertificate, type CertificateInfo } from "./cert";
export { docxPlainText, docxXmlToText } from "./docx";

export { crc32, zipStore, type ZipEntry } from "./zip-write";
export {
  RENAME_DEFAULTS,
  applyRenameFind,
  planRename,
  renameOne,
  sanitizeFileName,
  splitFileName,
  type NameParts,
  type RenameCaseMode,
  type RenameError,
  type RenameOptions,
  type RenamePlan,
  type RenameRow,
} from "./rename-plan";
export {
  clockToMs,
  convertSubtitle,
  decodeSubtitleBytes,
  detectSubtitleFormat,
  formatAss,
  formatAssTime,
  formatSrt,
  formatSrtTime,
  formatSubtitle,
  formatVtt,
  formatVttTime,
  parseAss,
  parseSrt,
  parseSubtitle,
  parseVtt,
  shiftCues,
  subtitleStats,
  type SubtitleConvertOptions,
  type SubtitleConvertResult,
  type SubtitleCue,
  type SubtitleError,
  type SubtitleFormat,
  type SubtitleParseResult,
  type SubtitleStats,
} from "./subtitle";

export { compressText, decompressText } from "./compress";

export { decodeThunder, encodeQqdl, encodeThunder, type ThunderDecodeResult, type ThunderProtocol } from "./thunder";
export { jsonToQuery, queryToJson } from "./query";
export {
  decryptText,
  desEncryptBlock,
  encryptText,
  type SymAlgorithm,
  type SymCipherSpec,
  type SymEncoding,
  type SymMode,
} from "./sym-cipher";
export { buildUrlShortcut, normalizeShortcutUrl, shortcutFileName, type ShortcutInput } from "./shortcut";
export {
  buildDirectoryTree,
  renderTreeMarkdown,
  renderTreeText,
  treeToPaths,
  type DirectoryTreeResult,
  type TreeItem,
  type TreeStyle,
} from "./directory-tree";
export {
  createSseParser,
  formatSseEvent,
  parseSseStream,
  type SseEvent,
  type SseParseResult,
  type SseParser,
  type SsePending,
} from "./sse";
export {
  calcCps,
  createMoveTracker,
  doubleClickGap,
  mouseButtonName,
  type MouseButtonName,
  type MoveSnapshot,
  type MoveTracker,
} from "./mouse";
export {
  SCREEN_PATTERNS,
  patternBackground,
  stepPattern,
  type ScreenPattern,
  type ScreenPatternId,
} from "./screen-test";
export {
  clipboardSnippet,
  clipboardTextStats,
  pickClipboardKind,
  type ClipboardItemKind,
  type ClipboardTextStats,
} from "./clipboard";
export {
  SHORTCUT_CATEGORIES,
  WIN_SHORTCUTS,
  searchShortcuts,
  shortcutKeyTokens,
  type ShortcutCategory,
  type ShortcutItem,
} from "./win-shortcuts";
export {
  generateRsaKeyPair,
  maxPlaintextBytes,
  rsaDecrypt,
  rsaDerToPem,
  rsaEncrypt,
  rsaPemToDer,
  type RsaKeyPairPem,
  type RsaModulusBits,
} from "./rsa";
export {
  SCRYPT_LIMITS,
  hmacSha256,
  pbkdf2Sha256,
  scrypt,
  sha256,
  type ScryptOptions,
} from "./scrypt";
export {
  JSON_EXCEL_MAX_COLUMNS,
  JSON_EXCEL_MAX_INPUT_BYTES,
  JSON_EXCEL_MAX_ROWS,
  buildJsonExcelTable,
  buildXlsx,
  columnLetter,
  jsonToExcel,
  sanitizeSheetName,
  type JsonExcelBuildResult,
  type JsonExcelCell,
  type JsonExcelErrorCode,
  type JsonExcelOptions,
  type JsonExcelResult,
  type JsonExcelTable,
} from "./json-excel";
export {
  JSON_TREE_MAX_BYTES,
  JSON_TREE_MAX_NODES,
  JSON_TREE_MAX_UNDO,
  appendChildAtPath,
  childCountOf,
  convertToType,
  countNodes,
  defaultExpanded,
  flattenTree,
  formatJson,
  getAtPath,
  moveArrayItem,
  nodeKind,
  parseJsonTree,
  pathKey,
  removeAtPath,
  renameKeyAtPath,
  rekeyExpanded,
  setNodeTypeAtPath,
  setValueAtPath,
  valueFromInput,
  type EditValueResult,
  type JsonNodeKind,
  type JsonPath,
  type JsonTreeError,
  type JsonTreeParseResult,
  type JsonValue,
  type RenameKeyResult,
  type TreeRow,
} from "./json-tree";

export {
  JSON_ESCAPE_MAX_INPUT,
  escapeJsonText,
  unescapeJsonText,
  type JsonEscapeError,
  type JsonEscapeResult,
} from "./json-escape";
export {
  CHINESE_COLORS,
  CHINESE_COLOR_FAMILIES,
  CHINESE_COLOR_GROUPS,
  findChineseColor,
  searchChineseColors,
  type ChineseColor,
  type ChineseColorFamily,
} from "./chinese-colors";

export {
  JSON_HIGHLIGHT_MAX_INPUT,
  highlightJson,
  type JsonHighlightError,
  type JsonHighlightLine,
  type JsonHighlightResult,
  type JsonHighlightStats,
  type JsonHighlightToken,
  type JsonIndent,
  type JsonTokenKind,
} from "./json-highlight";

export {
  HTPASSWD_BCRYPT_COST_DEFAULT,
  HTPASSWD_BCRYPT_COST_MAX,
  HTPASSWD_BCRYPT_COST_MIN,
  HTPASSWD_BCRYPT_MAX_PASSWORD_BYTES,
  HTPASSWD_BCRYPT_SALT_LENGTH,
  HTPASSWD_SALT_ALPHABET,
  apr1Md5,
  generateHtpasswd,
  sha1Bytes,
  type HtpasswdError,
  type HtpasswdResult,
  type HtpasswdScheme,
} from "./htpasswd";

export {
  normalizeNewSuffix,
  parseArrowRules,
  parseExtensionFilter,
  planBatchReplace,
  type BatchReplaceError,
  type BatchReplaceFile,
  type BatchReplaceOptions,
  type BatchReplaceResult,
  type BatchReplaceRow,
  type BatchReplaceRule,
  type ExtensionFilter,
  type ParsedArrowRules,
} from "./batch-file-replace";
export {
  TXT_DEDUPE_DEFAULT_MAX_KB,
  TXT_DEDUPE_DEFAULT_MIN_KB,
  TXT_DEDUPE_MAX_BYTES,
  TXT_DEDUPE_MIN_TITLE_LENGTH,
  TXT_DEDUPE_QUARANTINE_DIR,
  analyzeTxtFiles,
  chooseKeeper,
  decodeTxtBytes,
  dedupeRowsToCsv,
  kbToBytes,
  normalizeTxtForCompare,
  txtTitleOf,
  type DedupeStrategy,
  type TxtDedupeInput,
  type TxtDedupeOptions,
  type TxtDedupeResult,
  type TxtDedupeStats,
  type TxtDuplicateGroup,
  type TxtFileInfo,
  type TxtFileStatus,
  type TxtTitleGroup,
} from "./txt-dedupe";
