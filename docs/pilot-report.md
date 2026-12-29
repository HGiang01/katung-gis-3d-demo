# Báo cáo khu vực thử

Đo ngày 29/12/2026, phiên bản dữ liệu `2026-12-29-pilot`: 3 file LAS (`cloud22_sub_block_0`, `cloud22_sub_block_1`, `cloud38`), 55,9 triệu điểm gốc, 22,0 triệu điểm sau khi làm thưa 0,25 m.

Máy đo: i5-14600KF, RTX 3060, Chrome, màn hình 1920×1080. **Chưa đo trên laptop demo.**

## Kết quả

| Tiêu chí | Đạt khi | Đo được | Kết luận |
| --- | --- | --- | --- |
| Ảnh lệch point cloud, 10 điểm | Dưới 0,5 m | Lớn nhất 0,11 m | Đạt |
| Địa hình lệch point cloud, 10 điểm | Dưới 0,5 m | Lớn nhất 0,13 m | Đạt |
| Mép giữa hai file `cloud22` | Không thấy gờ | Trung vị 9 mm, 99% dưới 14 cm | Đạt |
| Thời gian thấy toàn cảnh | Dưới 5 giây | 4,1 đến 4,8 giây lần đầu, 1,7 giây các lần sau | Đạt, sát ngưỡng |
| Độ mượt khi xoay | Từ 30 khung hình/giây | 70 đến 73 khung hình/giây | Đạt trên máy này |
| Tổng số điểm cho 71 file | Dưới 300 triệu | Ước tính 550 triệu | **Không đạt** |

Thời gian tải đo qua dev server trên cùng máy, chưa tính tốc độ mạng nội bộ.

## Độ lệch tại 10 điểm

| # | File | Lệch ngang (m) | Địa hình trừ point cloud (m) | Độ khớp hoa văn |
| --- | --- | --- | --- | --- |
| 1 | cloud22_sub_block_0 | 0.08 | 0.09 | 0.97 |
| 2 | cloud22_sub_block_0 | 0.07 | 0.13 | 0.63 |
| 3 | cloud22_sub_block_0 | 0.02 | 0.10 | 0.90 |
| 4 | cloud22_sub_block_0 | 0.11 | 0.08 | 0.53 |
| 5 | cloud22_sub_block_0 | 0.08 | -0.04 | 0.87 |
| 6 | cloud22_sub_block_1 | 0.10 | -0.01 | 0.79 |
| 7 | cloud22_sub_block_1 | 0.09 | 0.05 | 0.94 |
| 8 | cloud22_sub_block_1 | 0.11 | 0.08 | 0.82 |
| 9 | cloud22_sub_block_1 | 0.10 | 0.13 | 0.82 |
| 10 | cloud38 | 0.08 | 0.03 | 0.80 |

- **Lệch ngang:** so khớp hoa văn giữa ảnh và màu của point cloud trong ô 64×64 m.
- **Độ cao:** địa hình lấy trong Cesium, so với điểm LiDAR trên mặt đất trống gần tâm ô.
- **Ô bị loại:** chỉ dùng ô có độ khớp trên 0,5, nên 2 ô bị loại. Một ô cho kết quả lệch 5,6 m, nhưng đây là khớp nhầm: 23 trên 24 ô chồng lấn xung quanh lệch dưới 0,4 m.

## Độ mượt

| Khoảng cách camera | Khung hình/giây | 95% khung hình dưới | Số điểm đang vẽ |
| --- | --- | --- | --- |
| 2.500 m | 72,7 | 15,9 ms | 69 nghìn |
| 600 m | 71,6 | 17,9 ms | 2,3 triệu |
| 120 m | 69,5 | 18,7 ms | 3,0 triệu |

## Lỗi đã sửa trong lúc đo

`py3dtiles` ghi sai số hình học lớn gấp 100 lần, nên Cesium luôn tải toàn bộ point cloud. Góc toàn cảnh tải 3.406 tile trong 27 giây. Sau khi sửa trong pipeline, nó chỉ tải 8 tile.

## Ước tính cho 71 file

Tính theo tỉ lệ từ khu vực thử; 1,41 tỉ điểm gốc, gấp 25 lần khu vực thử.

| Bước | Thời gian | Kết quả |
| --- | --- | --- |
| Làm thưa point cloud | Khoảng 1 giờ 15 phút | 5 GB (file trung gian) |
| Tạo tile point cloud | Khoảng 15 phút | 8 GB |
| Ảnh trực giao | Khoảng 35 phút | Dưới 2 GB |
| Địa hình | Khoảng 15 phút | Dưới 1 GB |
| **Tổng** | **Khoảng 2 giờ 20 phút** | **Khoảng 16 GB, cộng 16 GB tạm khi xử lý ảnh** |

Bộ nhớ khi tạo tile từ 550 triệu điểm chưa được đo; Docker hiện có 15 GB.

## Quyết định: khoảng cách giữa các điểm

| `point_spacing_m` | Ước tính tổng số điểm |
| --- | --- |
| 0,25 (hiện tại) | 550 triệu |
| 0,30 | 430 triệu |
| 0,35 | 330 triệu |
| 0,40 (suy ra, chưa đo) | Dưới 300 triệu |

Hai mức 0,30 và 0,35 đo trên `cloud22_sub_block_0`, tức mật độ của một khu vực nhiều cây trồng.

**Đã chốt ngày 29/12/2026: giữ 0,25 m, chấp nhận vượt mức 300 triệu điểm.** Sau khi sửa lỗi trên, trình duyệt chỉ tải phần đang nhìn, nên tổng số điểm gần như không ảnh hưởng độ mượt. Cái giá là khoảng 8 GB ổ đĩa.
