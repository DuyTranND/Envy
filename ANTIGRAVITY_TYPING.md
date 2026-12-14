# Nhiệm vụ: làm phần luyện viết tiếng Anh bằng cách gõ máy cho TwoTongues

Thư mục dự án: `E:\TwoTongues` (Windows). PWA tự học ngoại ngữ cho người Việt: React 19, TypeScript 7, Vite 8. Người dùng có tiếng Anh từ B1 trở lên, muốn luyện **viết tiếng Anh bằng bàn phím**. Sau này muốn bán app.

**Làm sau khi phần trò chuyện AI (`ANTIGRAVITY_CHAT.md`) đã xong**, vì cả hai cùng sửa `src/i18n.ts` và `public/sw.js`. Nếu phần đó đang dở ở một phiên khác thì dừng và báo người dùng.

Làm từ đầu đến cuối, chỉ hỏi khi thật sự cần người dùng. Phiên trước bị ngắt thì xem phần đã có rồi làm tiếp.

## Đã có sẵn

- `public/content/english.json`: 1.200 câu thật từ Tatoeba, do người tự khai là bản ngữ tiếng Anh viết, giữ nguyên văn. Mỗi câu: `{ id: "e:123", group: "short" | "medium" | "long", en, by }`. Mỗi nhóm 400 câu: 5-8, 9-13 và 14-22 từ. Nhóm chia theo độ dài và độ hiếm của từ, **không phải trình độ CEFR, đừng ghi là B1/B2**.
- `scripts/build_english.py`: script tạo file trên từ dữ liệu đã tải trong `.tools/sources`. Không cần tải thêm. Chạy mất vài phút.
- Câu Trung-Việt-Anh HSK 1-3 trong `public/content/hsk1.json` đến `hsk3.json`: `sentences[id]` có `vi`, `en`. Bản tiếng Việt do AI dịch, một phần tiếng Anh đã sửa theo Anh-Mỹ.
- Trang Luyện viết chữ Hán: `src/ui/Writing.tsx`, `src/writing.css`, `src/i18n-writing.ts`. Làm theo cùng phong cách.

## Không được đụng vào

- `personal/`, các script khác trong `scripts/`, các file khác trong `public/content/`, `CODEX_HSK456.md`, `tests/core.test.ts`, `tests/write.test.ts`.
- Cách hoạt động của phần luyện chữ Hán và phần trò chuyện AI.
- Cấu trúc `Review`, IndexedDB, cổng và địa chỉ `127.0.0.1`. Đổi là người dùng mất kết quả học.
- Tiến trình ở cổng 4173, 5173 mà không phải do bạn mở. Nếu cổng 5173 đang bị chiếm thì báo người dùng.
- Không tự viết hay dùng AI tạo thêm câu. Nội dung phải từ nguồn có thật.
- Không commit, không push.

Trước khi sửa, chép các file sẽ sửa sang thư mục tạm **ngoài** `E:\TwoTongues` và ghi đường dẫn vào báo cáo.

Đọc trước: `src/main.tsx`, `src/ui/Writing.tsx`, `src/ui/Hanzi.tsx`, `src/ui/Progress.tsx`, `src/lib/speech.ts`, `src/lib/content.ts`, `src/lib/records.ts`, `src/lib/types.ts`, `src/i18n.ts`, `src/i18n-writing.ts`, `src/style.css`, `src/writing.css`, `public/sw.js`.

## 1. Vị trí trong app

Trong trang **Luyện viết**, thêm hai nút ở đầu: **Chữ Hán** và **Tiếng Anh**. Nhớ lựa chọn lần trước bằng `localStorage`. Bấm "Viết chữ X" trong Từ vựng vẫn phải mở thẳng phần chữ Hán. Không thêm mục mới vào thanh điều hướng.

Phần Tiếng Anh cho chọn cách tập và độ dài câu (Ngắn, Vừa, Dài), rồi bấm bắt đầu. Mỗi lượt 10 câu, có hiện đang ở câu mấy, thoát được giữa chừng.

## 2. Ba cách tập

**Nghe rồi gõ** (mặc định)
- App đọc câu, không hiện chữ. Người dùng gõ lại rồi bấm Enter để chấm.
- Có nút nghe lại và nghe chậm.
- Chấm xong hiện câu đúng và tô rõ từng chỗ: từ sai (gõ gì, đúng là gì), từ thiếu, từ thừa. Ghi bằng chữ, không chỉ bằng màu.
- Sai chữ hoa hoặc dấu câu thì chỉ nhắc, không tính là lỗi, vì không nghe ra được.
- `I'm` và `I am` là khác nhau ở cách tập này, vì người dùng phải nghe ra.

**Dịch sang tiếng Anh**
- Hiện câu tiếng Việt, người dùng gõ câu tiếng Anh. Dùng câu HSK 1-3 có đủ `vi`, `en` và câu tiếng Anh từ 6 từ trở lên, không trùng nhau. Cách tập này không dùng nhóm Ngắn/Vừa/Dài, nên ẩn lựa chọn đó.
- Một câu có nhiều cách dịch đúng. Vì vậy **không được ghi "Sai"**. Hiện câu của người dùng cạnh câu mẫu, tô chỗ khác, ghi rõ "Khác câu mẫu chưa chắc là sai".
- Dạng viết tắt chắc chắn như `I'm/I am`, `don't/do not` coi như giống nhau. Không tự mở `'s` và `'d` vì có nhiều nghĩa.
- Người dùng tự chọn "Ổn rồi" hoặc "Cần tập lại".

**Gõ nhanh**
- Hiện câu mẫu, người dùng gõ theo. Ký tự đúng, sai và vị trí đang gõ hiện ngay khi gõ.
- Đồng hồ chạy từ phím đầu tiên. Gõ khớp hết câu thì tự xong. Enter cũng kết thúc được.
- Hiện số từ mỗi phút, tính theo chuẩn 5 ký tự là 1 từ, và độ chính xác. Độ chính xác tính cả phím gõ sai đã xóa đi.
- Câu bỏ dở không được tính tốc độ. Kỷ lục chỉ tính khi gõ khớp hết câu và độ chính xác từ 95%. Lưu kỷ lục riêng cho từng nhóm câu.
- Không cho dán chữ vào.

**Chung**
- Câu sai hoặc "Cần tập lại" quay lại một lần ở cuối lượt. Câu vẫn chưa đúng thì lượt sau hiện trước. Sau đó ưu tiên câu chưa gặp.
- Hết lượt hiện tóm tắt: số câu đúng ngay lần đầu, các câu còn cần tập, và tốc độ nếu là Gõ nhanh.
- Lưu ở một khóa `localStorage` riêng, ví dụ `twotongues.typing`. Không ghi vào `Review`, không tính vào lịch ôn hay số ngày học. Nói rõ điều này trong trang.

## 3. Ô gõ

- Tắt gợi ý và tự sửa: `spellCheck={false}`, `autoCorrect="off"`, `autoCapitalize="off"`, `autoComplete="off"`, `lang="en"`.
- Bỏ qua Enter khi `isComposing`. Enter chấm, Enter lần nữa sang câu tiếp. Giữ phím Enter không được làm nhảy câu.
- Nhắc người dùng chuyển Unikey hoặc bộ gõ tiếng Việt sang tiếng Anh. Ô gõ có chữ tiếng Việt có dấu thì nhắc ngay tại đó.
- Nháy đơn cong `’` và nháy thẳng `'` coi như nhau. Khoảng trắng thừa bỏ qua.
- Tự đưa con trỏ vào ô khi sang câu mới. Toàn bộ bài tập làm được bằng bàn phím.

## 4. Giọng đọc tiếng Anh

- Thêm vào `src/lib/speech.ts` và dùng chung cách dừng (`hush`), để không có hai giọng đọc chồng nhau. Không làm đổi giọng tiếng Trung.
- Chỉ dùng giọng `en-US`, ưu tiên giọng tự nhiên của Edge. Người dùng muốn giọng Florida nhưng trình duyệt không có, nên không được ghi là giọng Florida.
- Mặc định là tốc độ người bản ngữ, mốc trong `PLAN.md` là 6,2 âm tiết/giây. Đo bằng vài câu thật để chọn `rate`, ghi số đo và tên giọng đã đo vào báo cáo. Nghe chậm là nút riêng.
- Không có giọng `en-US` thì báo rõ và vẫn dùng được hai cách tập còn lại.

## 5. Phần chấm

- Đặt ở `src/lib/typing.ts`, là hàm thuần, không phụ thuộc React.
- So theo từ bằng phép căn chỉnh (edit distance), không so theo vị trí. Thiếu một từ ở đầu câu không được làm các từ sau bị báo sai hết.

## 6. Dữ liệu và chạy không mạng

- Chỉ tải `english.json` khi mở phần Tiếng Anh. Tải lỗi thì hiện thông báo và nút thử lại, không làm hỏng cả app.
- Thêm file này vào danh sách lưu sẵn trong `public/sw.js` và tăng số phiên bản cache.
- Đọc lướt đủ 1.200 câu. Câu không hợp để học (xúc phạm, bạo lực, định kiến giới, chính trị, sai ngữ pháp, tiếng Anh-Anh) thì loại bằng danh sách id trong `scripts/build_english.py` rồi chạy lại script. Đã thấy ít nhất một câu đùa về người vợ và một câu về tra tấn lọt qua bộ lọc. Không sửa chữ trong câu.
- Trong mục Nguồn nội dung của trang Tiến độ, ghi thêm tên tác giả của các câu này (trường `by`). Tatoeba yêu cầu ghi công (CC BY 2.0 FR). Danh sách tác giả hiện tại chỉ lấy từ câu tiếng Trung.

## 7. Giao diện

- Đủ chữ tiếng Việt và tiếng Anh, viết ngắn, dễ hiểu. Để ở file riêng như `src/i18n-typing.ts`, gộp giống `i18n-writing.ts`.
- Dùng lại màu, nút và khoảng cách đang có. Màu đỏ chỉ dùng cho lỗi. Chữ câu gõ đủ to.
- Dùng được ở bề ngang 375px, không tràn ngang.
- Kết quả chấm phải được trình đọc màn hình đọc ra (`role="status"`).

## 8. Kiểm tra

Tạo `tests/typing.test.ts`, có ít nhất:
- Gõ đúng hết; sai một từ; thiếu từ đầu, giữa và cuối; thừa từ; ô trống.
- Khác chữ hoa, dấu câu, khoảng trắng và hai kiểu nháy đơn thì không tính lỗi.
- `I'm` và `I am` khác nhau ở Nghe rồi gõ, giống nhau ở Dịch.
- Tính đúng số từ mỗi phút và độ chính xác, kể cả phím sai đã xóa.
- Câu bỏ dở không tạo kỷ lục.
- `english.json`: đúng 400 câu mỗi nhóm, id không trùng, câu nào cũng có tác giả, số từ đúng với nhóm.

Chạy, với Node trong `.tools\node` đưa vào PATH của phiên đó:

```powershell
$env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm test
```

```powershell
$env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm run build
```

Nếu `core.test.ts` lỗi vì bản dịch HSK 4-6 chưa xong thì chỉ ghi vào báo cáo, không sửa test.

Sau đó thử thật trong trình duyệt: làm hết một lượt 10 câu ở cả ba cách tập, có cố ý gõ sai, tải lại trang rồi xem câu sai có quay lại không. Thử thêm 375px, giao diện tiếng Anh, và xác nhận phần luyện chữ Hán vẫn chạy. Nhìn console không có lỗi.

## 9. Báo cáo

Viết tiếng Việt, ngắn:
- Đã làm gì, sửa những file nào, bản sao lưu ở đâu.
- Kết quả test và build, ghi đúng số qua và số lỗi.
- Số câu đã loại, giọng và tốc độ đã đo.
- Việc chưa thử được. Không ghi là đã thử nếu chưa thử.
- Cập nhật một dòng ở `PLAN.md`, mục Kỹ thuật.

Không làm trong lần này: chấm bài viết tự do bằng AI, tài khoản, đồng bộ, bảng xếp hạng.
