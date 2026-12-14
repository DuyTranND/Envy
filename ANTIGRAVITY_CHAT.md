# Nhiệm vụ: thêm trò chuyện bằng giọng nói với AI (Gemini 4 Live) vào TwoTongues

Thư mục dự án: `E:\TwoTongues` (Windows, không phải git repo). Đây là PWA tự học tiếng Trung cho người Việt: React 19, TypeScript 7, Vite 8. Người dùng mới học HSK 1, sau này muốn bán app. App đã có hội thoại thu sẵn để nghe, nhại, đóng vai. Việc của bạn là thêm phần **nói chuyện tự do bằng tiếng Trung với AI**, chạy trên máy người dùng.

Làm từ đầu đến cuối. Chỉ dừng để hỏi khi thật sự cần người dùng (dán khóa API, nói thử bằng mic). Nếu phiên trước bị ngắt, xem phần đã có rồi làm tiếp.

## Không được đụng vào

Có thể một AI khác (Codex) đang dịch dữ liệu trong cùng thư mục này. Vì vậy **không sửa, không xóa, không chạy**:
- `personal/`, `scripts/`, `public/content/`, `CODEX_HSK456.md`
- `tests/core.test.ts`, `PLAN.md`. Test mới để ở `tests/chat.test.ts`. Nội dung muốn ghi vào `PLAN.md` thì đưa vào báo cáo cuối.

Nếu `tests/core.test.ts` lỗi vì bản dịch HSK 4-6 đang làm dở thì ghi vào báo cáo, đừng sửa test hay dữ liệu.

Không tắt tiến trình đang chạy ở cổng 4173 hay 5173 mà không phải do bạn mở. Cần khởi động lại thì nhờ người dùng. Không đổi cổng, không đổi địa chỉ `127.0.0.1`: dữ liệu học nằm trong trình duyệt theo địa chỉ, đổi là người dùng thấy mất hết kết quả học. Không đổi cấu trúc IndexedDB và `Review`.

Trước khi sửa, chép các file sẽ sửa sang một thư mục tạm **ngoài** `E:\TwoTongues` và ghi đường dẫn vào báo cáo.

## Đọc trước khi viết

Code: `src/main.tsx`, `src/ui/Speak.tsx`, `src/ui/Talk.tsx`, `src/ui/app-context.ts`, `src/lib/audio.ts`, `src/lib/speech.ts`, `src/lib/pinyin.ts`, `src/lib/content.ts`, `src/lib/types.ts`, `src/i18n.ts`, `src/style.css`, `vite.config.ts`, `public/sw.js`.

Tài liệu Google. Mở và đọc thật, **không viết API theo trí nhớ** vì nó đổi thường xuyên:
- https://ai.google.dev/gemini-api/docs/live-api
- https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens
- https://ai.google.dev/gemini-api/docs/live-api/session-management
- https://ai.google.dev/gemini-api/docs/live-api/best-practices
- https://ai.google.dev/gemini-api/docs/live-guide
- https://ai.google.dev/gemini-api/docs/pricing

Model trò chuyện: `gemini-4-live` (bảng giá ghi miễn phí cả hai chiều ở Free Tier). Đặt tên model và tên giọng thành hằng số ở một chỗ. Không tự đổi sang model khác; nếu model này không chạy được thì báo lỗi thật cho người dùng.

## Khóa API

- Khóa nằm ở `E:\TwoTongues\.env.local`, một dòng `GEMINI_API_KEY=...`. **Người dùng tự tạo và tự dán.** Bạn không đòi khóa trong chat, không mở, không in, không ghi log nội dung file này.
- Thêm `.env*` vào `.gitignore` và tạo `.env.example` với giá trị trống (thêm `!.env.example`).
- Không đặt tên biến bắt đầu bằng `VITE_`, không dùng `define` để đưa khóa vào code. Khóa chỉ được dùng ở phía máy chủ, không bao giờ gửi cho trình duyệt.
- Máy chủ đọc file lúc có yêu cầu, để dán khóa xong không phải khởi động lại app.

## Máy chủ

Viết một plugin Vite trong file riêng, ví dụ `server/live.ts`, gắn vào cả `configureServer` và `configurePreviewServer` như plugin `personal()` đang làm (app thật chạy bằng `vite preview` ở cổng 4173). Thêm `server` vào `include` của `tsconfig.json`. Ba địa chỉ:

1. `GET /api/live/status` trả JSON `{ "ready": true | false }`, cho biết đã có khóa chưa.
2. `POST /api/live/token` nhận id tình huống và danh sách từ đã học, trả về token tạm (ephemeral token).
3. `POST /api/live/explain` nhận một câu tiếng Trung, trả JSON `{ pinyin, vi, en }`.

Yêu cầu:
- Chỉ nhận yêu cầu có `Host` là `127.0.0.1:<cổng>` và `Origin` khớp, để trang web lạ không gọi trộm và xài khóa.
- Giới hạn kích thước body, kiểm tra kiểu dữ liệu. Từ gửi lên chỉ được chứa chữ Hán và có giới hạn số lượng, độ dài.
- Token tạm: dùng 1 lần, hết hạn ngắn vừa đủ một cuộc trò chuyện, khóa cứng model và cấu hình (giọng, system instruction, transcription) ở phía máy chủ theo cách tài liệu hướng dẫn.
- Có `Cache-Control: no-store`. Lỗi trả về mã rõ ràng (chưa có khóa, khóa sai, hết lượt miễn phí, mất mạng), không kèm khóa hay nguyên văn lỗi có khóa.

`/explain` dùng model chữ Flash hiện hành còn gói miễn phí, chọn theo bảng giá, yêu cầu trả JSON theo schema. Tiếng Việt tự nhiên, tiếng Anh kiểu Mỹ, pinyin có dấu thanh. Trình duyệt nhớ kết quả trong phiên để không hỏi lại cùng một câu. Nếu nó lỗi hoặc hết lượt, cuộc nói chuyện vẫn phải chạy tiếp, chỉ thiếu phần dịch.

## Trò chuyện

**Tình huống lấy từ nguồn thật.** Người dùng không muốn nội dung do AI bịa. Mỗi tình huống dựa trên một hội thoại có sẵn trong `public/content/dialogues.json`. Đọc file đó rồi chọn khoảng 8 tình huống khác nhau, gần HSK 1: làm quen, gia đình, xem ảnh, sinh nhật, cuối tuần, nhà hàng, gọi điện, trường học. Gợi ý xem `d:22`, `d:25`, `d:32`, `d:44`, `d:51`, `d:53`, `d:57`, `d:61`. Thêm một lựa chọn "Nói tự do". Máy chủ đưa lời thoại gốc của tình huống vào system instruction làm mẫu.

**System instruction** phải bảo AI:
- Là người Bắc Kinh trò chuyện với người Việt mới học. Nói tiếng phổ thông chuẩn, không giọng địa phương.
- Tốc độ mặc định **tự nhiên như người bản ngữ**. Chỉ nói chậm khi được yêu cầu, xong câu đó lại về tốc độ thường.
- Mỗi lượt tối đa một, hai câu ngắn, thường kết thúc bằng một câu hỏi dễ. Để người học nói nhiều hơn.
- Ưu tiên từ người dùng đã học (danh sách gửi kèm), rồi tới từ HSK 1. Danh sách quá dài thì ưu tiên từ mới học gần đây.
- Người học nói sai thì nói lại câu đúng thật ngắn rồi trò chuyện tiếp. Không khen quá lời, không giảng dài.
- Không nghe rõ thì hỏi lại, không đoán bừa. Không khẳng định người học phát âm đúng thanh điệu.
- Người học bí và hỏi bằng tiếng Việt hoặc Anh thì giúp một câu ngắn bằng tiếng đó, rồi quay lại tiếng Trung.
- AI mở lời trước.

"Từ đã học" là từ trong khóa có trong `cards`.

**Âm thanh**
- Mic bật với `echoCancellation`, `noiseSuppression`, `autoGainControl`. Dùng AudioWorklet chuyển thành đúng định dạng PCM mà tài liệu yêu cầu, không dùng `ScriptProcessorNode`.
- Phát tiếng trả lời liền mạch, không giật. Khi người dùng chen ngang (API báo `interrupted`), dừng ngay và xóa phần chưa phát.
- Vào cuộc thì dừng mọi âm thanh khác của app (`hush()`).
- Kết thúc, đổi trang, bấm thanh điều hướng hay lỗi: tắt mic, đóng kết nối, dừng tiếng. Đèn mic của trình duyệt phải tắt. Chú ý StrictMode chạy effect hai lần, không được mở hai kết nối.
- Không lưu và không ghi âm giọng người dùng.

**Thời lượng:** mỗi cuộc tối đa 8 phút, hiện đồng hồ, báo khi còn 1 phút, hết giờ thì kết thúc êm. Tài liệu ghi một kết nối chỉ kéo dài khoảng 10 phút và im lặng 120 giây có thể bị ngắt; xác nhận lại trong tài liệu và xử lý cả hai. Người dùng im lặng lâu thì kết thúc và nói rõ lý do. Không tự nối lại vô hạn, vì sẽ tốn lượt.

## Giao diện

Đặt trong trang **Luyện nói** (`Speak.tsx`), phía trên danh sách hội thoại, không thêm mục mới vào thanh điều hướng. Component mới ở `src/ui/Chat.tsx`, phần kết nối và âm thanh ở `src/lib/live.ts`. Dùng lại kiểu dáng, màu và class có sẵn trong `src/style.css`; không thêm thư viện giao diện.

- Màn chọn tình huống: danh sách ngắn, mỗi dòng có câu Trung đầu tiên và nghĩa.
- Trong cuộc trò chuyện: trạng thái rõ ràng (đang kết nối, đang nghe bạn, AI đang nói), lời của hai bên, nút tắt/mở mic, nút **Nói lại chậm**, nút **Kết thúc**.
- Lời thoại: **chữ Hán to và nổi nhất, pinyin nhỏ và nhạt** (người dùng đã yêu cầu điều này), kèm nghĩa Việt và Anh như phần hội thoại đang hiện, dùng lại hàm `both`. Có nút ẩn/hiện pinyin và bản dịch.
- Pinyin ưu tiên lấy từ khóa học (`byHanzi`, `wordPinyin`), từ ngoài khóa thì lấy từ `/explain`.
- Phần chữ của người dùng là thứ máy nghe được, có thể sai. Ghi một dòng nhỏ: máy nghe ra chữ đúng không có nghĩa là bạn phát âm đúng thanh. **Không chấm điểm phát âm.**
- Kết thúc: hiện lại toàn bộ lời thoại và nút "Nói tiếp cuộc mới". Không ghi vào lịch ôn, không lưu lại.
- Trước lần nói đầu tiên, báo ngắn: giọng nói được gửi tới Google, gói miễn phí cho phép Google dùng nội dung để cải thiện sản phẩm, đừng nói thông tin riêng. Người dùng bấm đồng ý mới bật mic. Chỉ nhớ lựa chọn này trong `localStorage`.
- Nên nhắc đeo tai nghe để AI không nghe lại tiếng của chính nó.
- Chưa có khóa: hiện hướng dẫn tạo `.env.local`, không hiện lỗi kỹ thuật. `/api/live/status` không trả JSON hợp lệ (bản app đặt ở chỗ khác, không có máy chủ này) thì ẩn cả phần trò chuyện. Lưu ý `vite preview` có thể trả `index.html` với mã 200 cho địa chỉ lạ, nên phải kiểm tra `Content-Type`.
- Mọi chữ đưa vào `src/i18n.ts`, đủ cả `vi` và `en`. Viết ngắn, dễ hiểu. Dòng giới thiệu `talksNote` nói giọng chỉ nằm trong máy: câu đó vẫn đúng cho hội thoại thu sẵn, đừng để nó bị hiểu nhầm sang phần AI.
- Dùng được trên màn hình điện thoại 375px và bằng bàn phím.

Service worker không được lưu bất cứ thứ gì ở `/api/`. Sửa `public/sw.js` cho bỏ qua `/api/` và tăng số của `CACHE`.

Thư viện: được cài `@google/genai` nếu cần, không cài gì khác. Nếu dùng nó trong trình duyệt thì tải bằng `import()` khi bắt đầu trò chuyện, để trang chính không nặng thêm.

Chỉ làm tiếng Trung. Không làm tiếng Anh, tài khoản, thanh toán hay chấm phát âm trong lần này. Không đăng ký thanh toán, không thêm thẻ, không bật gói trả tiền.

## Kiểm tra

Node nằm trong dự án. Lệnh PowerShell:

```powershell
$env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm test
```

```powershell
$env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm run build
```

1. `tests/chat.test.ts` (dùng `node:test` như file có sẵn): kiểm tra Host/Origin lạ bị chặn, body xấu bị chặn, thiếu khóa thì báo đúng, từ không hợp lệ bị loại, mọi tình huống trỏ tới hội thoại có thật, đổi mẫu âm thanh sang PCM đúng, `vi` và `en` trong i18n có cùng khóa. Không gọi Google trong test.
2. Chạy app và thử: chưa có khóa, từ chối mic, mất mạng, hết lượt, bấm Kết thúc lúc AI đang nói, đổi trang giữa cuộc. Chỗ không tạo được lỗi thật thì giả lập phản hồi.
3. Dùng chuỗi giả làm khóa, build, rồi tìm trong `dist`: không được thấy chuỗi đó hay chữ `GEMINI_API_KEY`. Nếu `.env.local` đã có khóa thật thì **không ghi đè**; chỉ kiểm tra tên biến. Gọi thử `/.env.local` và `/@fs/E:/TwoTongues/.env.local` ở cổng 5173: phải bị chặn.
4. Khi phần còn lại đã xong, nhờ người dùng:
   - Tạo khóa ở https://aistudio.google.com/apikey rồi tự dán vào `.env.local`.
   - Mở lại app, nói thử 2 phút, cho biết giọng có chuẩn không, tốc độ có tự nhiên không, chen ngang có được không.

Chưa có khóa thì không được nói là đã chạy được với Gemini. Ghi rõ phần nào đã thử thật, phần nào mới giả lập.

## Xong nghĩa là

- Có khóa thì nói chuyện được hai chiều, AI dùng câu ngắn vừa trình độ, hiện đủ Trung, pinyin, Việt, Anh.
- Không có khóa thì app cũ vẫn chạy y như trước.
- Test mới qua hết, build thành công, khóa không nằm trong `dist` hay log.
- Tắt cuộc trò chuyện là mic tắt thật.

Báo cáo cuối bằng tiếng Việt, ngắn, dễ hiểu: đã làm gì, file nào mới hoặc bị sửa, kết quả test và build, phần chưa thử thật, người dùng cần làm gì tiếp.
