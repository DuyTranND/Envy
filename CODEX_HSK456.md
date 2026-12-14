# Nhiệm vụ: dịch câu ví dụ HSK 4-6 cho app TwoTongues

Thư mục dự án: `E:\TwoTongues` (Windows, không phải git repo). App tự học tiếng Trung cho người Việt, mỗi câu ví dụ phải hiện đủ **Trung, Việt, Anh**. HSK 1-3 đã xong, việc của bạn là HSK 4-6.

Làm hết mọi câu. Đừng dừng giữa chừng để hỏi "có làm tiếp không". Nếu phiên bị ngắt, người dùng sẽ gửi lại đúng prompt này: hãy xem phần đã lưu rồi làm tiếp, không làm lại từ đầu.

## Hiện trạng

Dữ liệu ở `personal/content/hsk4.json`, `hsk5.json`, `hsk6.json`. Mỗi file có `words` (danh sách từ) và `sentences` (object, khóa là id câu). Từ trỏ tới câu qua `words[].sentences`.

```json
"a1611376470069-0": {"id": "a1611376470069-0", "zh": "我确定他会生气。", "tokens": ["我", "确定", "..."]}
"4473150": {"id": "4473150", "zh": "对此你确定吗？", "tokens": ["..."], "en": "Are you sure about this?", "by": "...", "enBy": "...", "enId": "..."}
```

Id bắt đầu bằng `a` là câu từ bộ thẻ Anki của người dùng; id toàn số là câu từ Tatoeba.

| Cấp | Tổng câu | Thiếu tiếng Việt | Thiếu tiếng Anh | Thiếu ít nhất một thứ tiếng |
|---|---|---|---|---|
| 4 | 2.013 | 1.567 | 1.329 | 2.006 |
| 5 | 2.898 | 2.657 | 2.224 | 2.895 |
| 6 | 2.905 | 2.768 | 2.453 | 2.903 |
| Cộng | 7.816 | 6.992 | 6.006 | 7.804 |

Đếm lại trước khi làm. Nếu lệch bảng này thì tin vào file và ghi lại trong báo cáo.

## Nơi lưu bản dịch

Lưu vào `personal/translations/hsk4-001.json`, `hsk4-002.json`... mỗi file khoảng 100 câu, theo thứ tự câu trong file gốc, UTF-8 không BOM:

```json
{
  "a1611376470069-0": {"zh": "我确定他会生气。", "vi": "Tôi chắc chắn anh ấy sẽ giận.", "en": "I'm sure he'll be mad."},
  "4473150": {"zh": "对此你确定吗？", "vi": "Bạn có chắc về chuyện này không?"}
}
```

- `zh` chép y nguyên câu gốc, để phát hiện khi câu gốc thay đổi.
- Chỉ ghi `vi` khi câu chưa có tiếng Việt.
- Ghi `en` khi câu chưa có tiếng Anh, hoặc khi câu tiếng Anh có sẵn sai nghĩa, gượng, hay dùng kiểu Anh-Anh.
- **Không** lưu vào `scripts/translations.json`. Nội dung bộ thẻ Anki chỉ để tự học, phải nằm trong `personal/` (đã git-ignore) và không được lọt vào `public/`, `src/` hay `dist/`.

Lưu xong từng file rồi mới làm file kế tiếp.

## Cách dịch

Bạn tự đọc và tự dịch từng câu. Không gọi Google Translate, DeepL, API hay thư viện dịch máy nào, không viết script ghép nghĩa từng từ. Script chỉ dùng để lấy câu ra, ghi file và kiểm tra.

Khi lấy câu ra để dịch, kèm theo từ đang học (`hanzi`) và nghĩa của nó (`vi`, `en` trong `words`), vì nhiều câu ngắn chỉ rõ nghĩa khi biết từ đang học.

**Tiếng Việt**
- Tự nhiên như người Việt nói, đúng nghĩa câu Trung, không dịch từng chữ. Từ đang học phải nhận ra được trong câu dịch.
- Xưng hô theo ngữ cảnh. Không có ngữ cảnh thì: 我 = tôi, 你 = bạn, 您 = ông/bà hoặc anh/chị, 他 = anh ấy, 她 = cô ấy, 它 = nó, 我们 = chúng tôi, 咱们 = chúng ta. Chọn khác đi khi câu cho thấy rõ là bố mẹ, con cái, vợ chồng, thầy trò, trẻ em, người già.
- Thành ngữ: dùng thành ngữ Việt tương đương nếu có, không thì diễn nghĩa. Từ Hán-Việt chỉ dùng khi người Việt thật sự dùng, tránh từ giống chữ nhưng khác nghĩa.
- Tên người Trung viết theo âm Hán-Việt (王 = Vương, 李 = Lý). Địa danh dùng tên quen trong tiếng Việt (北京 = Bắc Kinh).

**Tiếng Anh**
- Anh-Mỹ tự nhiên: spelling Mỹ (color, gray, traveled), từ Mỹ (movie, apartment, vacation, soccer), dùng dạng rút gọn khi là văn nói.
- Tên người Trung viết pinyin không dấu (Wang, Li).

**Cả hai**
- Dịch từ câu **tiếng Trung**, không dịch từ câu Anh hay câu Việt có sẵn.
- Giữ đúng sắc thái: câu hỏi ra câu hỏi, văn trang trọng ra trang trọng.
- Cụm từ không phải câu (ví dụ 责任事故, 上门服务) thì dịch thành cụm từ: không viết hoa đầu, không chấm cuối. Câu hoàn chỉnh thì viết hoa đầu và có dấu câu, kể cả khi câu Trung thiếu dấu.
- Mỗi ô chỉ một bản dịch, không ghi chú, không ngoặc giải thích, không đưa nhiều phương án.

**Không được sửa:** `zh`, `tokens`, `read`, `by`, `enBy`, `enId`, danh sách từ, và các câu tiếng Việt đã có sẵn từ bộ thẻ. Thấy câu Trung sai chữ hoặc câu Việt có sẵn sai nghĩa thì ghi id, câu và lý do vào `personal/translations/can-xem-lai.md`, vẫn dịch theo nghĩa hợp lý nhất rồi làm tiếp.

## Đưa vào app

1. Trước khi sửa gì, sao lưu `personal/content` sang `personal/content-backup` (nếu bản sao lưu đã có thì giữ nguyên, đừng ghi đè).
2. Trong `scripts/build_personal.py`, thêm hàm đọc mọi `personal/translations/*.json` và áp vào `sentences`, gọi ngay sau `bc.translate(sentences)`. Quy tắc: chỉ áp khi `zh` khớp; `vi` chỉ điền khi câu chưa có; `en` thì ghi đè. Một id xuất hiện ở hai file thì báo lỗi và dừng. Lưu ý script này xóa và tạo lại `personal/content` mỗi lần chạy, nên bản dịch phải nằm ngoài thư mục đó.
3. Chạy lại bằng PowerShell ở thư mục dự án:

   ```powershell
   python -X utf8 scripts/build_personal.py "E:/X_Others/Data/Hanzi"
   ```

   Cần gói `zstandard` (Python miniconda trên máy đã có). Chỉ đọc thư mục `E:\X_Others\Data\Hanzi`, không sửa gì trong đó. Không chạy `build_content.py --refresh`.
4. So với bản sao lưu: số từ phải là 997 / 1.591 / 1.792, tập id câu và mọi trường ngoài `vi`, `en` phải y hệt. Nếu khác hoặc script lỗi thì khôi phục từ bản sao lưu, áp bản dịch thẳng vào ba file JSON bằng cùng quy tắc, và nói rõ trong báo cáo.
5. Thêm vào test HSK 4-6 trong `tests/core.test.ts`: mọi câu phải có `vi` và `en` không rỗng, và `en` không dính từ Anh-Anh (dùng lại regex của test HSK 1-3).
6. Chạy test và build (Node nằm trong dự án):

   ```powershell
   $env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm test
   ```

   ```powershell
   $env:PATH = "E:\TwoTongues\.tools\node;$env:PATH"; npm run build
   ```

7. Cập nhật dòng "HSK 4-6 bản tự học" trong `PLAN.md`: bỏ phần "Còn thiếu: 6.992/7.816 câu...", thay bằng số câu đã dịch, ghi rõ do AI (Codex) dịch và nằm ở `personal/translations`.

Không đổi giao diện, không đổi phần khác của app, không cài thêm thư viện, không tắt tiến trình đang chạy ở cổng 4173.

## Tự kiểm tra

Sau **mỗi file 100 câu**, đọc lại toàn bộ file đó cạnh câu Trung và sửa câu sai nghĩa, câu gượng, câu bỏ sót ý. Chạy script kiểm tra: đủ id, `zh` khớp, không ô rỗng, không còn chữ Hán trong `vi`/`en` (trừ câu nói về chính chữ Hán).

Sau khi xong **mỗi cấp**, lấy ngẫu nhiên 50 câu và đọc lại như người chưa thấy bản dịch. Có từ 3 câu sai nghĩa trở lên thì rà lại cả cấp đó.

## Xong nghĩa là

- 7.816/7.816 câu HSK 4-6 có đủ `vi` và `en`.
- `npm test` qua hết, `npm run build` thành công, `dist` không chứa file nào từ `personal`.
- Mọi trường khác giống bản sao lưu.

Báo cáo cuối viết bằng tiếng Việt, ngắn: số câu đã dịch theo từng cấp, số câu tiếng Anh đã sửa, kết quả test và build, kết quả đọc lại 50 câu mỗi cấp, số câu trong `can-xem-lai.md`, và việc gì chưa làm được. Không báo xong nếu còn câu thiếu.
