# Biolab 5 · Tomb of Honor

[เดินสำรวจแผนที่ Biolab 5 บน GitHub Pages](https://ultimatenavee.github.io/biolab5-explorer/)

แบบจำลองสามมิติของชั้น 5 ใต้เมือง Lighthalzen สำหรับเดินชมสภาพแวดล้อมในเบราว์เซอร์ ทางเดินและระดับพื้นอิงการสำรวจแผนที่ งานสถาปัตยกรรม เครื่องจักร ซาก วัสดุ และแสงสร้างขึ้นใหม่ใน Blender

**ระยะที่ 4** เพิ่มมอนสเตอร์ 13 อาชีพ รวม 19 ตัว พร้อมคู่มือหมุนดูโมเดลสามมิติและแผนที่เลือกจุดชม ตัวละครมีท่าหายใจอยู่กับที่ ใช้สัดส่วนหัวใหญ่แบบสไปรต์และออกแบบทรงผม เสื้อผ้า และอาวุธแต่ละอาชีพใน Blender จุดชมจัดวางสำหรับเดินสำรวจ จำนวนตัวต่ออาชีพอิงข้อมูลนำทางของแผนที่ ไม่มีระบบต่อสู้ในรุ่นนี้

[Guillotine Cross](https://ultimatenavee.github.io/biolab5-explorer/?monster=1) · [Arch Bishop](https://ultimatenavee.github.io/biolab5-explorer/?monster=2) · [Warlock](https://ultimatenavee.github.io/biolab5-explorer/?monster=3) · [Ranger](https://ultimatenavee.github.io/biolab5-explorer/?monster=4) · [Mechanic](https://ultimatenavee.github.io/biolab5-explorer/?monster=5) · [Rune Knight](https://ultimatenavee.github.io/biolab5-explorer/?monster=6) · [Royal Guard](https://ultimatenavee.github.io/biolab5-explorer/?monster=7) · [Geneticist](https://ultimatenavee.github.io/biolab5-explorer/?monster=8) · [Sorcerer](https://ultimatenavee.github.io/biolab5-explorer/?monster=9) · [Sura](https://ultimatenavee.github.io/biolab5-explorer/?monster=10) · [Shadow Chaser](https://ultimatenavee.github.io/biolab5-explorer/?monster=11) · [Maestro](https://ultimatenavee.github.io/biolab5-explorer/?monster=12) · [Wanderer](https://ultimatenavee.github.io/biolab5-explorer/?monster=13)

[ลองเดินย่ำน้ำ](https://ultimatenavee.github.io/biolab5-explorer/?visit=water) เริ่มโดยก้มมองผิวน้ำ กด **W** เดินแล้วปล่อยเพื่อดูวงคลื่นที่ค่อย ๆ จาง กด **G** เพื่อเงยหน้าหรือก้มดูน้ำอีกครั้ง เสียงเริ่มเมื่อมีการกดปุ่มหรือแตะหน้าจอ หากเคยปิดเสียงไว้ให้กด **T**

[เริ่มที่ร่องน้ำเหนือ](https://ultimatenavee.github.io/biolab5-explorer/?visit=6) · [ประตูคู่เหนือ](https://ultimatenavee.github.io/biolab5-explorer/?visit=north) · [ประตูคู่ใต้](https://ultimatenavee.github.io/biolab5-explorer/?visit=south)

จากร่องน้ำเหนือ เดินไปทางกรงจนถึงตะแกรงขวางทาง แล้วอ้อมด้านซ้ายที่ X 135 เพื่อไปยังบันไดคู่

## เริ่มเดิน

เปิดหน้าหลัก รอให้แผนที่โหลด แล้วกด **เริ่มสำรวจ** ใช้ปุ่มลูกศรหรือกดลากบนภาพเพื่อมองรอบตัว เว็บปิดการล็อกเมาส์ไว้เป็นค่าเริ่มต้น

| ปุ่ม | การใช้งาน |
|---|---|
| J · R | เปิดคู่มือมอนสเตอร์ หรือเลือกดูอาชีพใกล้ตัว |
| N · Shift + N | ไปอาชีพถัดไปหรือย้อนกลับ |
| B | ซ่อนหรือแสดงมอนสเตอร์ทั้งชั้น |
| W A S D · Shift · Z | เดิน วิ่ง และเดินช้า |
| ลากภาพ · ลูกศร | หมุนมุมมอง |
| G | ก้มดูคลื่นน้ำหรือเงยหน้า |
| C | สลับเดิน มุมสูง และบิน |
| ล้อเมาส์ · + − | ซูมในมุมสูง |
| F · E Q | บินหรือลงพื้น ปรับความสูงขณะบิน |
| Tab | เปิดหรือปิดแผนที่ คลิกพื้นที่เดินได้เพื่อย้ายตำแหน่ง |
| M · 1 ถึง 0 | เปิดหรือปิดแผนที่ย่อ เลือกจุดหมายสิบแห่ง |
| L · T | ไฟฉายและเสียง |
| H · P · V | ซ่อนข้อมูล ดู FPS สลับคุณภาพ |
| Esc | พัก ดูวิธีควบคุม และปรับคุณภาพภาพ |
| Home | กลับสะพานใต้ |

บนจอสัมผัส เลื่อนวงกลมซ้ายเพื่อเดิน ลากภาพเพื่อมองรอบตัว ใช้สองนิ้วซูมในมุมสูง และแตะปุ่มกล้องเพื่อเปลี่ยนมุมมอง

## ไฟล์เว็บ

ใช้เบราว์เซอร์ที่รองรับ WebGL 2 และ DecompressionStream เสิร์ฟ index.html, view.js, hall.b5z และ cast.b5z ในโฟลเดอร์นี้เป็นเว็บไซต์แบบสแตติก โดยวาง index.html ไว้ที่รากของเว็บ ไฟล์ .b5z เป็นข้อมูลไบนารีที่บีบอัดภายในแอป ไม่ต้องตั้ง Content-Encoding เป็น gzip บนเซิร์ฟเวอร์

ไม่มีบริการภายนอก สคริปต์ติดตาม คุกกี้ หรือการส่งข้อมูลตำแหน่งผู้ชมออกจากหน้าเว็บ

งานศึกษาสามมิติโดยแฟนเกม อ้างอิงสถานที่จาก Ragnarok Online ชื่อผลงานต้นทางและชื่อเฉพาะเป็นของผู้ถือสิทธิ์ที่เกี่ยวข้อง โครงการนี้ไม่มีส่วนเกี่ยวข้องอย่างเป็นทางการกับผู้พัฒนาหรือผู้ให้บริการเกม
