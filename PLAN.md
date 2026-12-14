# TwoTongues: plan v2

**Trạng thái (14/12/2026):** đã có HSK 1-3 (995 từ), HSK 4-6 (4.380 từ, chỉ để tự học, lấy từ bộ thẻ Anki của bạn), 70 hội thoại để luyện nói và băng FSI để tự học. Chạy bằng `start.cmd`. Mốc 14 ngày học thử vẫn giữ, chạy song song, không còn là điều kiện để làm tiếp.

**Giọng và tốc độ (bạn chốt 13/12/2026)**
- Tốc độ mặc định là tốc độ người bản ngữ. "Nghe chậm" chỉ là tùy chọn, tắt sẵn. Áp dụng cho cả tiếng Trung và tiếng Anh.
- Tiếng Trung: ưu tiên giọng chuẩn Bắc Kinh. Tiếng Anh: ưu tiên giọng Florida. Không tìm được giọng vùng đó thì chỉ cần đúng tốc độ.
- Hiện tại: câu ví dụ dùng giọng phổ thông chuẩn (zh-CN) của Edge. Từ đơn và hội thoại là người thật, nhưng nguồn không ghi người đọc quê ở đâu, nên chưa thể gọi là giọng Bắc Kinh.
- Số đo: hội thoại gốc chỉ 3,6 âm tiết/giây (đã bỏ chỗ ngắt), app phát nhanh lên khoảng 1,2-1,7 lần để đạt 5,2. Tiếng Anh lấy mốc 6,2 (Pellegrino và cộng sự, 2011).

Ngày 12/12/2026. Thay cho plan v1 (liệt kê tính năng, chưa có data, không có điểm dừng).

## 1. Mục tiêu

**Trước mắt:** bạn học xong HSK 1 theo đề cương mới bằng chính app này: 300 từ, 246 chữ nhận mặt, 70 điểm ngữ pháp, 59 nhiệm vụ giao tiếp.

**Sau đó:** bán cho người học quốc tế, nhưng chỉ khi app đã giúp được bạn và một nhóm nhỏ người lạ.

**Ba nguyên tắc**
1. Nội dung lấy từ nguồn có thật, ghi rõ tác giả và giấy phép. Không dùng bài do AI soạn.
2. Mỗi giai đoạn có con số để quyết định đi tiếp, sửa hay bỏ.
3. Nguồn không được phép bán thì không đưa vào bản thương mại.

## 2. Quyết định chính: tiếng Trung HSK 1 trước, tiếng Anh sau

- Bạn mới học tiếng Trung, nên app có ích rõ nhất và dễ biết nó có hiệu quả không.
- Tiếng Trung khó hơn về kỹ thuật (thanh điệu, nét chữ, pinyin). Làm được thì thêm tiếng Anh chủ yếu là thêm nội dung.
- Làm hai ngôn ngữ và bốn kỹ năng cùng lúc thì phần nào cũng dở dang.

## 3. Data đã đo

Ghép đề cương mới với từ điển CC-CEDICT, câu Tatoeba có bản dịch tiếng Anh, và bộ nét chữ Hanzi Writer:

| | HSK 1 | HSK 2 | HSK 3 |
|---|---|---|---|
| Số từ mới | 300 | 200 | 500 |
| Có trong từ điển | 300 | 200 | 500 |
| Có ít nhất 1 câu ví dụ vừa trình độ | 288 (96%) | 190 (95%) | 467 (93%) |
| Có ít nhất 3 câu | 278 | 173 | 404 |

- "Vừa trình độ" nghĩa là câu chỉ gồm các chữ thuộc cấp đó trở xuống. Chưa xét từ và ngữ pháp, nên vẫn cần lọc lại.
- Nét chữ: đủ 3.088/3.088 chữ của toàn đề cương.
- Chữ phải viết tay ở HSK 1-2 chỉ có 100 chữ, không phải toàn bộ 246 chữ của HSK 1.
- Đề cương có sẵn câu ví dụ ngữ pháp và danh sách nhiệm vụ giao tiếp. Đây là khung cho lộ trình học và tình huống luyện nói.

**Còn thiếu**

| Thiếu | Cách xử lý |
|---|---|
| Nghĩa và câu dịch tiếng Việt (chỉ 667 câu Trung-Việt trên Tatoeba) | Đã bù 14/12/2026: AI (Claude) dịch 2.037 câu HSK 1-3 sang tiếng Việt và sửa 999 câu tiếng Anh theo tiếng Anh Mỹ (`scripts/translations.json`), có ghi trong phần Nguồn nội dung của app |
| Giọng người thật cho câu ví dụ (audio tiếng Trung trên Tatoeba không được bán) | Từ đơn đã có audio-cmn. Câu tạm dùng giọng máy, thuê người bản xứ thu khi sắp bán |
| Hội thoại tự nhiên, dễ, được bán | Dùng COERLL (giáo viên soạn, CC BY) trước, thu âm riêng sau |
| Quyền dùng đề cương HSK để bán | Tự học thì chưa vướng. Phải làm rõ trước giai đoạn 5 |

### Đo thêm: toàn bộ HSK 1-9

Đếm bằng bộ lọc thật của app (câu chỉ gồm từ thuộc cấp đó trở xuống, pinyin khớp), nên thấp hơn bảng trên, vốn chỉ xét theo chữ.

| Cấp | Từ mới | Có ít nhất 1 câu thật | Từ có giọng người thật (audio-cmn) | Cộng dồn, 8 từ/ngày |
|---|---|---|---|---|
| 1 | 300 | 279 (93%) | 277 (92%) | 38 ngày |
| 2 | 197 | 179 (91%) | 177 (89%) | 2 tháng |
| 3 | 491 | 389 (79%) | 454 (91%) | 4 tháng |
| 4 | 990 | 655 (66%) | 830 (83%) | 8 tháng |
| 5 | 1.579 | 835 (53%) | 1.343 (84%) | 15 tháng |
| 6 | 1.777 | 648 (36%) | 1.358 (76%) | 22 tháng |
| 7-9 | 5.562 | 1.137 (20%) | 2.571 (46%) | 45 tháng |

- HSK 1-3 đủ data để làm ngay. Từ HSK 4 thiếu câu ví dụ nhiều, phải tìm thêm nguồn.
- **HSK 4-6 bản tự học (14/12/2026):** nghĩa tiếng Việt và ví dụ lấy nguyên văn từ bộ thẻ Anki ở `E:\X_Others\Data\Hanzi`, tạo bằng `python scripts/build_personal.py "E:/X_Others/Data/Hanzi"`, nằm trong `personal/content`. Mọi từ HSK 1-6 đều có nghĩa Trung, Việt, Anh; khoảng 1.000 từ thiếu, sai hoặc lệch nghĩa được sửa trong `scripts/meaning_fixes.txt`. 4.176 từ có ví dụ. Nghĩa tiếng Việt của HSK 1-3 cũng lấy từ bộ thẻ này (`personal/content/vi.json`). 7.804/7.816 câu ví dụ HSK 4-6 thiếu tiếng Việt hoặc tiếng Anh đã được AI dịch đủ (6.992 câu tiếng Việt, 6.006 câu tiếng Anh mới và 347 câu tiếng Anh sửa lại theo Anh-Mỹ), nằm ở `personal/translations`. 70 hội thoại (548 câu) đã được AI (Claude) dịch sang tiếng Việt và sửa 341 câu tiếng Anh, nằm trong `scripts/dialogue_translations.txt`. Bộ thẻ không ghi quyền sử dụng nên không đưa vào bản bán. Bản bán vẫn chỉ có HSK 1-3, muốn bán cấp 4-6 thì phải có nguồn khác.
- Nghĩa tự lấy từ từ điển hay sai nghĩa thường dùng. HSK 1 đã phải chọn lại nghĩa cho từng từ, các cấp sau cũng phải làm vậy.

### Data cho phần luyện nói

| Nguồn | Có gì | Dùng để | Quyền |
|---|---|---|---|
| audio-cmn | 8.596 từ và 1.707 âm tiết, giọng người thật | Nghe mẫu rồi nhại từng từ, luyện thanh điệu | CC BY-SA, bán được nếu ghi công |
| Đề cương HSK | 59 nhiệm vụ giao tiếp HSK 1 | Biết cần nói được gì ở mỗi cấp | Chưa rõ khi bán |
| COERLL Chinese Dialogues | Hội thoại cho người mới, có lời thoại và bản dịch | Nghe, nhại, đóng vai | CC BY, bán được nếu ghi công |
| FSI Standard Chinese | 309 file băng theo tình huống: giới thiệu, tiền, hỏi đường, đi lại, hẹn gặp... Có băng riêng để luyện nói và luyện mẫu câu | Bài luyện nói hằng ngày | **Chỉ tự học.** Trang đầu sách ghi mua tài liệu không kèm quyền sao chép, bán lại. Ngôn ngữ thập niên 1970 |
| Common Voice zh-CN | 239 giờ câu ngắn do người Trung đọc, đã duyệt | Nhại câu theo nhiều giọng | CC0, bán được |
| CrossWOZ | Hội thoại chữ giữa người với người: khách sạn, nhà hàng, tàu điện, taxi | Tình huống đóng vai từ khoảng HSK 3 | Apache 2.0, bán được |
| OMPAL | 1.768 câu người Pháp học tiếng Trung đọc, 4 chuyên gia chấm cả thanh điệu | Kiểm tra máy chấm phát âm có đáng tin không | CC BY 4.0, bán được |

audio-cmn, COERLL và 4 phần đầu của FSI (121 file) đã tải. Máy nghe lại từng câu hội thoại đã cắt và khớp gần hết, nhưng chưa có người nghe thử. Đã xem và loại: NaturalConv, Elementary Chinese I của MSU, Elementary Mandarin (cấm dùng thương mại), iCALL (không mở).

## 4. Một buổi học, khoảng 20 phút

1. Ôn thẻ đến hạn (FSRS tự tính lịch).
2. Học 8 từ mới, mỗi từ kèm câu thật từ Tatoeba.
3. Viết 3 chữ trong danh sách phải viết tay.
4. Nghe một đoạn ngắn rồi trả lời (từ giai đoạn 2).
5. Nói theo một nhiệm vụ trong đề cương (từ giai đoạn 3).

Với 8 từ mỗi ngày, 300 từ mất khoảng 38 ngày học. Mở app chỉ có một nút "Học hôm nay", không bắt chọn giữa bốn mục.

## 5. Các giai đoạn

| | Làm gì | Đạt khi | Nếu không đạt |
|---|---|---|---|
| **1. Lõi HSK 1** | Từ vựng, câu ví dụ, viết chữ, buổi học hằng ngày, sao lưu dữ liệu | Bạn học ít nhất 10 trong 14 ngày và nhớ đúng từ 80% lượt ôn | Sửa buổi học, chưa thêm tính năng |
| **2. HSK 2-3, nghe và nói không cần AI** (đã làm) | 995 từ. 70 hội thoại COERLL: nghe, nhại từng câu, đóng vai, tự chấm, ôn lại theo lịch | Bạn nghe thử và xác nhận ít nhất 20 đoạn rõ, đóng vai được | Tìm hoặc thu bản ghi khác |
| **3. Nói với AI** | (a) Chấm phát âm. (b) Trò chuyện theo nhiệm vụ đề cương bằng Gemini 4 Live | Phần chấm bắt được ít nhất 80% lỗi thanh cố ý và báo sai không quá 10% câu đúng | Không hiện điểm thanh điệu, chỉ cho nghe lại giọng mình cạnh giọng mẫu |
| **4. Tiếng Anh** | Từ CEFR-J mức B1-B2, câu Tatoeba, bài nghe VOA, giọng Florida nếu tìm được, tốc độ bản ngữ | Bạn dùng xen kẽ với tiếng Trung trong 2 tuần | Tập trung bán riêng tiếng Trung |
| **5. Thử với 10 người lạ** | Đưa lên mạng, tài khoản, đồng bộ, giới hạn lượt AI | Sau 4 tuần còn ít nhất 4 người dùng, 3 người chịu trả tiền | Phỏng vấn và đổi hướng, chưa làm thanh toán |
| **6. Bán** | Thanh toán, audio thu riêng (người Bắc Kinh, người Florida), rồi mới tới App Store và Google Play | | |

Trước giai đoạn 5 phải khảo sát đối thủ và giá bán. Việc này **chưa làm**, nên chưa có cơ sở để nói app sẽ khác biệt ở đâu.

Các ngưỡng trên là mức tôi đề xuất, không phải chuẩn ngành.

**Phép thử giọng nói trước giai đoạn 3:** chạy máy chấm trên OMPAL rồi so với điểm của chuyên gia. Sau đó bạn thu 20 câu HSK 1, trong đó 10 câu cố ý sai thanh. Chạy qua Azure, iFlytek và Gemini rồi chọn theo kết quả.

## 6. Kỹ thuật

- **App:** React + TypeScript, dạng PWA. Giai đoạn 1 chạy trên máy bạn, dữ liệu học lưu trong trình duyệt và xuất ra file được.
- **Nội dung:** script tự tải và ghép nguồn thành các gói theo cấp độ. Mỗi mục lưu nguồn, tác giả, giấy phép và cờ "được bán". Bản thương mại tự loại mục không có cờ này.
- **Học:** mỗi lượt ôn được ghi thành một sự kiện có mã riêng, để sau này đồng bộ nhiều máy mà không mất dữ liệu.
- **AI (giai đoạn 3):** đi qua máy chủ riêng để giấu khóa API và đếm lượt dùng. Phần nói và phần chấm tách riêng để đổi nhà cung cấp được.
- **Viết chữ:** Hanzi Writer so với nét mẫu. Không cần model nhận diện. Trang Luyện viết (đã làm) có từng nét, viết cả chữ rồi chấm, viết nhanh có đo giờ, cạnh bên phải là hành thư. App tự báo sai thứ tự, ngược chiều, thiếu, thừa và nối nét (`src/lib/strokes.ts`). Hành thư chỉ có chữ mẫu từ font Zhi Mang Xing (OFL), không chấm thứ tự vì chưa có dữ liệu mở.
- **Luyện viết tiếng Anh:** thêm vào trang Luyện viết với 3 cách tập (nghe rồi gõ, dịch từ câu HSK 1-3, gõ nhanh đo từ/phút và độ chính xác), chấm bằng phép căn chỉnh từ trong `src/lib/typing.ts`, dùng 1.200 câu Tatoeba (`public/content/english.json`) và lưu riêng ở `twotongues.typing`.

## 7. Chi phí

| Khoản | Ước tính |
|---|---|
| Giai đoạn 1-2 | 0 USD |
| Nói với Gemini 4 Live, 10 phút | từ 0,12 USD |
| Một người nói 10 phút/ngày, 22 ngày/tháng | từ 2,6 USD, thực tế cao hơn do ngữ cảnh bị tính lại |
| Chấm phát âm Azure | 1 USD mỗi giờ audio |

Hệ quả khi bán: trò chuyện với AI phải giới hạn số phút hoặc nằm ở gói cao hơn. Không thể cho dùng không giới hạn với giá rẻ.

## 8. Không làm trong giai đoạn 1-4

Tài khoản, thanh toán, app cho store, bảng xếp hạng, nhận diện chữ viết tự do, HSK 4 trở lên cho bản bán.

## 9. Nguồn

| Nguồn | Giấy phép |
|---|---|
| [Đề cương HSK](https://www.chinesetest.cn/syllabus), lấy qua [ofou/hsk](https://github.com/ofou/hsk) | Quyền thương mại chưa rõ |
| [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) | CC BY-SA 4.0 |
| [Tatoeba, phần câu chữ](https://tatoeba.org/en/downloads) | CC BY 2.0 FR |
| [Hanzi Writer](https://hanziwriter.org/license.html) | Code MIT, data nét theo Arphic Public License |
| [COERLL Chinese Dialogues](https://coerll.utexas.edu/coerll/materials/language/chinese/) | CC BY |
| [CEFR-J](https://github.com/openlanguageprofiles/olp-en-cefrj) | Miễn phí cả thương mại, phải ghi nguồn |
| [VOA Learning English](https://learningenglish.voanews.com/p/6861.html) | Public domain, trừ nội dung AP, Reuters, AFP |

- Luyện nói: [audio-cmn](https://github.com/hugolpz/audio-cmn), [COERLL Chinese Dialogues](https://coerll.utexas.edu/coerll/oer/chinese-dialogues-podcast/), [FSI Standard Chinese](https://fsi-languages.yojik.eu/languages/oldfsi/languages/chinese.html), [Common Voice zh-CN](https://datacollective.mozillafoundation.org/datasets/cmflnuzw8fvgv2vdgt6f52qvh), [CrossWOZ](https://github.com/thu-coai/CrossWOZ), [OMPAL](https://github.com/phantomhsieh/OMPAL-corpus)
