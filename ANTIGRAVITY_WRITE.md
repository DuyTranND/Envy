> **ĐÃ LÀM XONG ngày 14/12/2026 (Claude). Không chạy lại prompt này.** Code ở `src/ui/Writing.tsx`, `src/ui/Pad.tsx`, `src/lib/strokes.ts`, test ở `tests/write.test.ts`.

# Nhiệm vụ: làm trang Luyện viết, báo sai thứ tự nét và tập viết nhanh cho TwoTongues

Thư mục dự án: `E:\TwoTongues` (Windows, không phải git repo). PWA tự học tiếng Trung cho người Việt: React 19, TypeScript 7, Vite 8. Người dùng mới học HSK 1, sau này muốn bán app.

**Làm việc này sau khi `ANTIGRAVITY_CHAT.md` đã xong**, vì cả hai cùng sửa `src/i18n.ts`, `src/style.css` và `public/sw.js`. Nếu phần đó đang làm dở ở một phiên khác thì dừng và báo người dùng. Nếu nó chưa bắt đầu thì cứ làm việc này trước.

Làm từ đầu đến cuối, chỉ hỏi khi thật sự cần người dùng. Phiên trước bị ngắt thì xem phần đã có rồi làm tiếp.

## Hiện trạng

- `src/ui/Write.tsx` dùng `hanzi-writer`: xem nét, tô theo nét mờ, rồi tự viết.
- Nó **chỉ xuất hiện trong buổi học hằng ngày**, sau phần học từ, mỗi ngày 3 chữ. Không có trang riêng, nên người dùng không thấy phần luyện viết ở đâu.
- Viết sai thứ tự thì nét bị từ chối và tính là một lỗi, nhưng **app không nói lỗi gì**. Người học cũng không được viết hết chữ rồi mới chấm.
- Chưa có kiểu viết nhanh.

Dữ liệu nét nằm trong `strokes` của app (`useApp()`), mỗi chữ có `strokes` và `medians`, xếp đúng thứ tự nét chuẩn Trung Quốc đại lục. Danh sách chữ phải viết tay là `pack.writing` (250 chữ HSK 1-3). Các chữ khác trong từ vựng cũng có dữ liệu nét.

## Không được đụng vào

- `personal/`, `scripts/`, `public/content/`, `CODEX_HSK456.md`, `tests/core.test.ts`, `PLAN.md`. Một AI khác (Codex) có thể đang dịch dữ liệu ở đó. Test mới để ở `tests/write.test.ts`. `core.test.ts` lỗi vì bản dịch HSK 4-6 làm dở thì chỉ ghi vào báo cáo.
- Cấu trúc `Review`, IndexedDB, cổng và địa chỉ `127.0.0.1`. Đổi là người dùng mất kết quả học.
- Tiến trình ở cổng 4173, 5173 mà không phải do bạn mở.

Trước khi sửa, chép các file sẽ sửa sang thư mục tạm **ngoài** `E:\TwoTongues` và ghi đường dẫn vào báo cáo.

Đọc trước: `src/ui/Write.tsx`, `src/ui/Session.tsx`, `src/ui/Words.tsx`, `src/ui/Hanzi.tsx`, `src/ui/Home.tsx`, `src/lib/session.ts`, `src/lib/types.ts`, `src/main.tsx`, `src/i18n.ts`, `src/style.css`, `public/sw.js`, và mã nguồn `node_modules/hanzi-writer/dist/index.esm.js` (phần quiz, `onMistake`, cách so nét).

## 1. Trang Luyện viết

- Thêm mục **Luyện viết** vào thanh điều hướng, ngay sau Luyện nói. Kiểm tra thanh này ở bề rộng 375px: đủ chỗ, không bị cắt, không cuộn ngang.
- Trang có danh sách chữ theo cấp HSK, ô tìm (chữ, pinyin, nghĩa), trạng thái chưa học / cần ôn / đã học. Mặc định đưa chữ cần ôn và chữ thuộc từ đã học lên trước.
- Trong hộp chi tiết của một từ ở trang Từ vựng, thêm nút **Viết chữ này**.
- Chọn chữ rồi chọn cách tập: **Từng nét**, **Viết cả chữ**, **Viết nhanh**.
- Tập ở trang này **không ghi vào lịch ôn** và không tính vào số chữ mới mỗi ngày. Chỉ buổi học hằng ngày mới ghi như hiện nay.

## 2. Báo sai thứ tự nét

Viết phần so nét thành hàm thuần trong `src/lib/strokes.ts`, không phụ thuộc DOM, để test được. Nhận các nét người dùng vẽ và `medians`, trả về loại lỗi của từng nét:

| Loại | Nghĩa | Câu báo mẫu |
|---|---|---|
| Sai thứ tự | Nét đúng hình và đúng chỗ, nhưng là nét khác trong chữ | "Đúng nét, sai thứ tự. Bạn vừa viết nét 4, giờ phải là nét 2." |
| Ngược chiều | Đúng nét nhưng kéo ngược | "Nét này kéo từ trái sang phải." |
| Sai hình hoặc lệch chỗ | Không khớp nét nào | "Nét chưa đúng hình hoặc lệch chỗ." |
| Thiếu, thừa nét | Chỉ ở kiểu viết cả chữ | "Thiếu nét 3." |
| Nối nét | Một lần vẽ phủ nhiều nét liền nhau | "Bạn viết liền nét 2 và 3." |

So theo **vị trí, hướng, độ dài và hình dạng** cùng lúc. Nhiều chữ có nét gần giống nhau (三, 二, 日, 目), chỉ so hình là báo nhầm. Không chắc thì nói là chưa chắc, **đừng khẳng định người học sai**.

**Từng nét:** giữ cách cũ (xem, tô, tự viết) nhưng khi nét bị từ chối phải nói rõ lỗi nào trong bảng trên. Sai thứ tự thì tô màu nét đúng phải viết lúc đó. Dùng lại dữ liệu mà `onMistake` trả về nếu đủ.

**Viết cả chữ:** khung trống, không nét mờ, không chặn giữa chừng. Người học viết hết chữ, bấm **Chấm**. App hiện:
- Chữ người học viết, mỗi nét có số thứ tự thật, nét sai thứ tự tô màu khác **và** có ký hiệu, không chỉ dựa vào màu.
- Bên cạnh là chữ chuẩn có số thứ tự nét.
- Danh sách lỗi ngắn gọn, nút phát lại thứ tự người học đã viết, nút xem thứ tự đúng, nút viết lại.
- Có **Bỏ nét vừa viết** và **Xóa hết** trước khi chấm. Chữ viết to, nhỏ hay lệch trong khung một chút vẫn chấm được: căn chỉnh lại trước khi so.

Một nét đặt sai thứ tự có thể làm mọi nét sau lệch số. Phải tìm cách ghép nét hợp lý nhất rồi báo **ít lỗi nhất**, không báo sai cả chuỗi.

Trong buổi học hằng ngày: thêm câu báo lỗi vào bước tự viết. Cách tính điểm `gradeWriting` giữ nguyên.

Vẽ được bằng chuột, ngón tay và bút (Pointer Events, `setPointerCapture`, `touch-action: none` trong khung viết). Viết trên điện thoại không được làm trang cuộn.

## 3. Viết nhanh

Có hai kiểu. **Chữ máy là kiểu chính, mở sẵn.** Hành thư là phần xem thêm, làm sau khi chữ máy đã xong.

### 3a. Chữ máy (kiểu chính)

Người dùng muốn nhìn đúng dáng chữ chuẩn hiện trên máy tính, viết theo và tập cho nhanh dần. Không nối nét, không rút nét. Chữ mẫu và thứ tự nét lấy từ `strokes` có sẵn, nên kiểu này **chấm được**, dùng lại hàm trong `src/lib/strokes.ts`.

1. **Nhìn mẫu:** chữ mẫu to có số thứ tự nét, nút phát lại nét ở tốc độ thường và tốc độ nhanh. Cạnh đó hiện cùng chữ bằng font tiếng Trung của máy, để người học quen dáng chữ gặp trên màn hình. Ghi chú: font trên máy có thể khác chữ viết tay vài chi tiết nhỏ, viết theo chữ mẫu to.
2. **Viết theo mẫu:** mẫu nằm cạnh khung trống, người học nhìn và viết liên tục, không bị chặn giữa chừng. Có thể bật nét mờ để tô.
3. **Viết nhanh 5 lượt:** viết cùng chữ 5 lần. Đồng hồ chạy từ lúc đặt bút nét đầu đến lúc nhấc bút nét cuối, tự sang lượt sau khi đủ số nét và có nút **Xong** cho lượt viết thiếu nét. Mỗi lượt hiện thời gian, số lỗi và loại lỗi.
4. **Viết nhanh cả từ, cả câu:** hiện từ hoặc câu ví dụ có sẵn trong app, mỗi chữ một ô, viết lần lượt từ trái sang phải. Chỉ lấy câu mà mọi chữ đều có dữ liệu nét. Cuối bài hiện tổng thời gian, số chữ mỗi phút và chữ nào sai.

Quy tắc:
- **Đúng trước, nhanh sau.** Chỉ tính kỷ lục cho lượt không có lỗi. Lượt nhanh mà sai thì nói rõ sai gì, không khen nhanh.
- Viết nhanh thì nét hay run và hơi lệch, nên được nới phần hình và vị trí. Không nới phần thứ tự nét, thiếu nét, thừa nét. Viết liền hai nét thì báo "nối nét", không coi là sai thứ tự.
- Chỉ so người học với chính họ. Không tự đặt mốc "đạt" theo giây.
- Kỷ lục mỗi chữ lưu trong `localStorage`, không đụng vào `Review` hay IndexedDB. Ghi trong app là kỷ lục chỉ nằm trong trình duyệt này.

### 3b. Hành thư (行书, xem thêm)

Kiểu chữ viết tay hằng ngày có nối và rút nét. Đặt ở tab phụ, không mở sẵn.

Giới hạn thật: chưa tìm thấy bộ dữ liệu mở nào ghi **thứ tự nét hành thư**. Chỉ có font cho hình chữ hoàn chỉnh. Vì vậy:
- **Không tự bịa** thứ tự nét, đường nối nét hay quy tắc hành thư. Người dùng yêu cầu nội dung phải từ nguồn thật.
- Không chấm đúng sai thứ tự ở kiểu này. Hành thư có chữ đổi thứ tự so với chữ chuẩn, nên chấm theo chữ chuẩn sẽ báo oan.

Font mẫu, đều ghi giấy phép OFL-1.1 (dùng thương mại được):
- `@fontsource/zhi-mang-xing`: hành thư, dùng làm mẫu chính.
- `@fontsource/liu-jian-mao-cao`: bay hơn, gần thảo thư, chỉ để xem thêm và ghi rõ là khó đọc hơn.

Đọc file giấy phép trong gói sau khi cài và ghi nguồn vào phần credits của app. Kiểm tra font có đủ mọi chữ trong `pack.writing` không. Chữ nào thiếu thì ẩn tab hành thư cho chữ đó, kiểu chữ máy vẫn còn, **không** để trình duyệt thay bằng font khác. Font nặng nên chỉ tải khi mở tab Hành thư, và dùng lại được khi mất mạng sau lần đầu.

Các bước tập:
1. **So sánh:** chữ chuẩn và chữ hành thư cạnh nhau.
2. **Tô theo:** chữ hành thư mờ làm nền, viết đè lên, được nối nét thoải mái.
3. **Tự viết:** khung trống, viết xong thì chồng lên mẫu để tự so, rồi tự chọn giống / gần giống / chưa giống.

Ghi rõ trong tab này: nên viết nhanh được chữ máy trước, chữ mẫu lấy từ font, app không chấm thứ tự nét hành thư.

Nếu tìm được nguồn mở có video hoặc dữ liệu thứ tự nét hành thư, cho dùng thương mại, thì ghi link và giấy phép vào báo cáo. Không tự tải về hay đưa vào app.

## Giao diện chung

- Dùng lại `Square`, `Pinyin`, `Gloss`, `Listen`, màu và class đang có. Chữ Hán là thứ nổi nhất, pinyin nhỏ và nhạt, nghĩa có cả Việt và Anh.
- Mọi chữ đưa vào `src/i18n.ts`, đủ `vi` và `en`, ngắn và dễ hiểu.
- Chỉ cài hai gói font ở trên, không thêm thư viện nào khác. Không dùng AI hay gửi nét viết ra ngoài, mọi thứ chạy trên máy.
- Nét viết không lưu lại, chỉ lưu kỷ lục thời gian.
- Trang dùng được bằng bàn phím, trừ phần vẽ. Tôn trọng `prefers-reduced-motion`.
- Nếu tài nguyên cần chạy offline thay đổi thì sửa `public/sw.js` và tăng số của `CACHE`.

## Kiểm tra

Node nằm trong dự án. Lệnh PowerShell:

```powershell
$env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm test
```

```powershell
$env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm run build
```

1. `tests/write.test.ts` chạy trên cả 250 chữ của `pack.writing`, tạo nét vẽ giả từ `medians` có thêm rung tay, phóng to nhỏ và xê dịch (dùng số ngẫu nhiên có hạt giống cố định):
   - Viết đúng: ít nhất 98% số chữ không bị báo lỗi nào.
   - Đổi chỗ hai nét liền nhau: ít nhất 95% số lần được báo sai thứ tự và chỉ đúng hai nét đó.
   - Kéo ngược một nét: ít nhất 95% được báo ngược chiều. Nét chấm quá ngắn thì cho phép báo chưa chắc.
   - Bỏ một nét, thêm một nét: báo đúng loại.
   - In ra danh sách chữ chưa đạt. Không hạ ngưỡng hay bỏ bớt chữ để test qua; không đạt thì báo số thật.
   - Mức nới của Viết nhanh: chạy lại các phép trên với rung tay mạnh hơn, báo tỉ lệ thật. Đổi thứ tự nét vẫn phải được phát hiện.
   - Lượt có lỗi không được thành kỷ lục.
2. Đây chỉ là nét giả. Tự vẽ thử trong app ít nhất 一 十 人 口 日 我 你 好, mỗi chữ một lần đúng, một lần sai thứ tự.
3. Thử ở 375px và màn hình máy tính, có mạng và mất mạng, giao diện Việt và Anh. Buổi học hằng ngày vẫn chạy và lưu kết quả như trước.
4. Nhờ người dùng viết thử khoảng 10 chữ và cho biết chỗ nào app báo oan hoặc bỏ sót.

## Xong nghĩa là

- Thấy mục Luyện viết ngay trên thanh điều hướng, mở được bất kỳ chữ nào trong danh sách.
- Viết sai thứ tự thì app nói rõ viết nhầm nét nào và đúng ra là nét nào.
- Viết nhanh kiểu chữ máy chạy được cho từng chữ, từ và câu: có mẫu, chấm thứ tự nét, đo thời gian, lưu kỷ lục của lượt viết đúng.
- Hành thư nằm ở tab phụ, có mẫu từ font thật, tô theo và tự viết.
- Test mới đạt ngưỡng, build thành công, lịch ôn cũ không thay đổi.

Báo cáo cuối bằng tiếng Việt, ngắn, dễ hiểu: đã làm gì, file nào mới hoặc bị sửa, tỉ lệ nhận đúng thật của từng loại lỗi, chữ nào còn báo nhầm, phần chưa thử, người dùng cần thử gì.
