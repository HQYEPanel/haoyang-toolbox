/** HTTP 速查数据（状态码 / 请求方法 / 常见请求头 / 常用端口）。 */

export interface HttpStatusRow {
  code: number;
  name: string;
  zh: string;
  en: string;
}

export interface HttpMethodRow {
  method: string;
  zh: string;
  en: string;
  safe: boolean;
  idempotent: boolean;
}

export interface HttpHeaderRow {
  name: string;
  zh: string;
  en: string;
  example: string;
}

export interface HttpPortRow {
  port: number;
  name: string;
  zh: string;
  en: string;
}

export const HTTP_STATUS: HttpStatusRow[] = [
  { code: 100, name: "Continue", zh: "继续，客户端应继续发送请求体", en: "Continue sending the request body" },
  { code: 101, name: "Switching Protocols", zh: "切换协议（如升级到 WebSocket）", en: "Switching protocols (e.g. WebSocket upgrade)" },
  { code: 102, name: "Processing", zh: "处理中（WebDAV）", en: "Processing (WebDAV)" },
  { code: 103, name: "Early Hints", zh: "早期提示，可预加载资源", en: "Early hints for preloading resources" },
  { code: 200, name: "OK", zh: "请求成功", en: "Request succeeded" },
  { code: 201, name: "Created", zh: "资源已创建", en: "Resource created" },
  { code: 202, name: "Accepted", zh: "请求已接受，正在处理", en: "Accepted for processing" },
  { code: 204, name: "No Content", zh: "成功但无响应体", en: "Success with no response body" },
  { code: 206, name: "Partial Content", zh: "部分内容（断点续传 / 分段请求）", en: "Partial content (range request)" },
  { code: 301, name: "Moved Permanently", zh: "永久重定向，后续请求应使用新地址", en: "Moved permanently to a new URL" },
  { code: 302, name: "Found", zh: "临时重定向", en: "Temporary redirect" },
  { code: 303, name: "See Other", zh: "查看其他地址，通常改为 GET", en: "See another URI, usually via GET" },
  { code: 304, name: "Not Modified", zh: "资源未修改，可使用缓存", en: "Not modified; cached copy is valid" },
  { code: 307, name: "Temporary Redirect", zh: "临时重定向，保持原请求方法", en: "Temporary redirect preserving the method" },
  { code: 308, name: "Permanent Redirect", zh: "永久重定向，保持原请求方法", en: "Permanent redirect preserving the method" },
  { code: 400, name: "Bad Request", zh: "请求格式错误或参数无效", en: "Malformed request or invalid parameters" },
  { code: 401, name: "Unauthorized", zh: "未认证，需要登录或提供凭据", en: "Authentication required" },
  { code: 403, name: "Forbidden", zh: "已认证但无权限访问", en: "Authenticated but access is forbidden" },
  { code: 404, name: "Not Found", zh: "请求的资源不存在", en: "Resource not found" },
  { code: 405, name: "Method Not Allowed", zh: "请求方法不被允许", en: "HTTP method not allowed" },
  { code: 406, name: "Not Acceptable", zh: "无法满足 Accept 头的要求", en: "Cannot satisfy the Accept header" },
  { code: 407, name: "Proxy Authentication Required", zh: "需要代理认证", en: "Proxy authentication required" },
  { code: 408, name: "Request Timeout", zh: "请求超时", en: "Request timed out" },
  { code: 409, name: "Conflict", zh: "请求与资源当前状态冲突", en: "Request conflicts with current state" },
  { code: 410, name: "Gone", zh: "资源已永久删除", en: "Resource permanently gone" },
  { code: 411, name: "Length Required", zh: "缺少 Content-Length", en: "Content-Length required" },
  { code: 412, name: "Precondition Failed", zh: "前置条件不满足", en: "Precondition failed" },
  { code: 413, name: "Payload Too Large", zh: "请求体过大", en: "Request payload too large" },
  { code: 414, name: "URI Too Long", zh: "请求地址过长", en: "Request URI too long" },
  { code: 415, name: "Unsupported Media Type", zh: "不支持的媒体类型", en: "Unsupported media type" },
  { code: 416, name: "Range Not Satisfiable", zh: "Range 范围无法满足", en: "Requested range not satisfiable" },
  { code: 418, name: "I'm a Teapot", zh: "彩蛋状态码：我是一个茶壶", en: "Teapot (April Fools' status code)" },
  { code: 422, name: "Unprocessable Content", zh: "格式正确但语义校验失败", en: "Well-formed but semantically invalid" },
  { code: 425, name: "Too Early", zh: "过早请求，防止重放攻击", en: "Too early to process; replay protection" },
  { code: 426, name: "Upgrade Required", zh: "需要升级协议", en: "Protocol upgrade required" },
  { code: 428, name: "Precondition Required", zh: "要求条件请求（如 If-Match）", en: "Precondition required" },
  { code: 429, name: "Too Many Requests", zh: "请求过于频繁，已触发限流", en: "Rate limit exceeded" },
  { code: 431, name: "Request Header Fields Too Large", zh: "请求头字段过大", en: "Request header fields too large" },
  { code: 451, name: "Unavailable For Legal Reasons", zh: "因法律原因不可用", en: "Unavailable for legal reasons" },
  { code: 500, name: "Internal Server Error", zh: "服务器内部错误", en: "Internal server error" },
  { code: 501, name: "Not Implemented", zh: "服务器未实现该功能", en: "Not implemented by the server" },
  { code: 502, name: "Bad Gateway", zh: "网关收到上游无效响应", en: "Invalid response from upstream" },
  { code: 503, name: "Service Unavailable", zh: "服务暂不可用（维护或过载）", en: "Service unavailable (maintenance or overload)" },
  { code: 504, name: "Gateway Timeout", zh: "网关等待上游超时", en: "Upstream timed out at the gateway" },
  { code: 505, name: "HTTP Version Not Supported", zh: "不支持的 HTTP 版本", en: "HTTP version not supported" },
  { code: 507, name: "Insufficient Storage", zh: "存储空间不足（WebDAV）", en: "Insufficient storage (WebDAV)" },
  { code: 511, name: "Network Authentication Required", zh: "需要网络认证（如 Wi-Fi 门户）", en: "Network authentication required" },
];

export const HTTP_METHODS: HttpMethodRow[] = [
  { method: "GET", zh: "获取资源，参数通常放在查询串", en: "Retrieve a resource; parameters in the query string", safe: true, idempotent: true },
  { method: "POST", zh: "提交数据或创建资源，可产生副作用", en: "Submit data or create a resource; may cause side effects", safe: false, idempotent: false },
  { method: "PUT", zh: "以请求体整体替换目标资源", en: "Replace the target resource with the request body", safe: false, idempotent: true },
  { method: "PATCH", zh: "对资源做局部修改", en: "Apply partial modifications to a resource", safe: false, idempotent: false },
  { method: "DELETE", zh: "删除指定资源", en: "Delete the target resource", safe: false, idempotent: true },
  { method: "HEAD", zh: "与 GET 相同但不返回响应体", en: "Same as GET without the response body", safe: true, idempotent: true },
  { method: "OPTIONS", zh: "查询资源支持的方法，CORS 预检使用", en: "Discover supported methods; used by CORS preflight", safe: true, idempotent: true },
  { method: "TRACE", zh: "回显收到的请求，用于诊断", en: "Echo the received request for diagnostics", safe: true, idempotent: true },
  { method: "CONNECT", zh: "建立到目标服务器的隧道（代理使用）", en: "Establish a tunnel to the target server (proxies)", safe: false, idempotent: false },
];

export const HTTP_HEADERS: HttpHeaderRow[] = [
  { name: "Accept", zh: "客户端可接受的响应媒体类型", en: "Media types the client accepts", example: "text/html, application/json" },
  { name: "Accept-Encoding", zh: "客户端支持的压缩编码", en: "Content encodings the client supports", example: "gzip, br" },
  { name: "Accept-Language", zh: "客户端偏好的语言", en: "Preferred natural languages", example: "zh-CN, en;q=0.8" },
  { name: "Authorization", zh: "身份凭据（如 Bearer Token、Basic）", en: "Credentials such as Bearer token or Basic auth", example: "Bearer TOKEN" },
  { name: "Cache-Control", zh: "请求或响应的缓存策略", en: "Caching directives for requests or responses", example: "no-cache, max-age=3600" },
  { name: "Content-Disposition", zh: "响应体的展示方式与下载文件名", en: "How to present the body and its filename", example: 'attachment; filename="a.zip"' },
  { name: "Content-Length", zh: "请求体或响应体的字节长度", en: "Size of the body in bytes", example: "1024" },
  { name: "Content-Type", zh: "请求体或响应体的媒体类型", en: "Media type of the body", example: "application/json; charset=utf-8" },
  { name: "Cookie", zh: "客户端携带的 Cookie", en: "Cookies sent by the client", example: "session=abc; theme=light" },
  { name: "ETag", zh: "资源版本的标识，用于缓存校验", en: "Resource version identifier for cache validation", example: '"33a64df5"' },
  { name: "Host", zh: "目标主机与端口（HTTP/1.1 必需）", en: "Target host and port (required in HTTP/1.1)", example: "example.com" },
  { name: "If-Modified-Since", zh: "条件请求：资源在该时间后未修改才返回 200", en: "Conditional request based on modification time", example: "Wed, 21 Oct 2026 07:28:00 GMT" },
  { name: "If-None-Match", zh: "条件请求：ETag 不匹配才返回内容", en: "Conditional request based on ETag", example: '"33a64df5"' },
  { name: "Location", zh: "重定向目标或新建资源的地址", en: "Redirect target or newly created resource URL", example: "/new-path" },
  { name: "Origin", zh: "发起跨域请求的来源", en: "Origin of a cross-origin request", example: "https://app.example.com" },
  { name: "Range", zh: "请求资源的部分字节范围", en: "Request a byte range of the resource", example: "bytes=0-1023" },
  { name: "Referer", zh: "发起请求的页面地址", en: "Address of the page making the request", example: "https://example.com/page" },
  { name: "Retry-After", zh: "限流或维护时建议的重试等待时间", en: "How long to wait before retrying", example: "120" },
  { name: "Set-Cookie", zh: "响应设置 Cookie", en: "Set a cookie in the response", example: "session=abc; HttpOnly; Secure" },
  { name: "User-Agent", zh: "客户端软件标识", en: "Client software identifier", example: "Mozilla/5.0 ..." },
  { name: "WWW-Authenticate", zh: "401 响应中声明需要的认证方式", en: "Authentication scheme required for 401", example: 'Basic realm="admin"' },
  { name: "Access-Control-Allow-Origin", zh: "CORS 允许的来源", en: "Origin allowed by CORS", example: "*" },
];

export const HTTP_PORTS: HttpPortRow[] = [
  { port: 21, name: "FTP", zh: "文件传输协议（控制端口）", en: "File Transfer Protocol (control)" },
  { port: 22, name: "SSH", zh: "安全外壳远程登录与 SFTP", en: "Secure Shell and SFTP" },
  { port: 23, name: "Telnet", zh: "远程终端（明文，不推荐）", en: "Telnet (plaintext, insecure)" },
  { port: 25, name: "SMTP", zh: "邮件发送（服务器间）", en: "SMTP mail transfer" },
  { port: 53, name: "DNS", zh: "域名解析（UDP / TCP）", en: "Domain Name System (UDP / TCP)" },
  { port: 80, name: "HTTP", zh: "超文本传输（明文）", en: "HTTP (plaintext)" },
  { port: 110, name: "POP3", zh: "接收邮件", en: "POP3 mail retrieval" },
  { port: 143, name: "IMAP", zh: "接收与管理邮件", en: "IMAP mail access" },
  { port: 443, name: "HTTPS", zh: "HTTP over TLS", en: "HTTP over TLS" },
  { port: 465, name: "SMTPS", zh: "SMTP over TLS", en: "SMTP over TLS" },
  { port: 587, name: "SMTP Submission", zh: "邮件客户端提交", en: "Mail submission" },
  { port: 993, name: "IMAPS", zh: "IMAP over TLS", en: "IMAP over TLS" },
  { port: 995, name: "POP3S", zh: "POP3 over TLS", en: "POP3 over TLS" },
  { port: 1433, name: "SQL Server", zh: "Microsoft SQL Server", en: "Microsoft SQL Server" },
  { port: 1521, name: "Oracle DB", zh: "Oracle 数据库监听", en: "Oracle database listener" },
  { port: 3306, name: "MySQL", zh: "MySQL / MariaDB", en: "MySQL / MariaDB" },
  { port: 3389, name: "RDP", zh: "Windows 远程桌面", en: "Windows Remote Desktop" },
  { port: 5432, name: "PostgreSQL", zh: "PostgreSQL 数据库", en: "PostgreSQL database" },
  { port: 6379, name: "Redis", zh: "Redis 缓存 / 键值库", en: "Redis key-value store" },
  { port: 8080, name: "HTTP Alt", zh: "HTTP 备用端口 / 代理", en: "Alternative HTTP / proxy port" },
  { port: 8443, name: "HTTPS Alt", zh: "HTTPS 备用端口", en: "Alternative HTTPS port" },
  { port: 9200, name: "Elasticsearch", zh: "Elasticsearch HTTP 接口", en: "Elasticsearch HTTP API" },
  { port: 27017, name: "MongoDB", zh: "MongoDB 数据库", en: "MongoDB database" },
];
