'use strict';
// Namunaviy ma'lumotlar. Haqiqiy loyihada ma'lumotlar bazasiga kiritiladi (admin orqali).
const SPECS=["Terapevt","Kardiolog","Nevrolog","Pediatr","Ginekolog","Urolog","Dermatolog","LOR","Oftalmolog","Endokrinolog","Stomatolog","Ortoped","Gastroenterolog"];
const CITIES=["Toshkent","Samarqand","Buxoro","Andijon","Namangan","Farg‘ona","Nukus","Qarshi"];
const DOCS_RAW=[
 ["Dilnoza Karimova","Terapevt","Toshkent",14,120000,4.8],["Bobur Rahmonov","Kardiolog","Toshkent",19,220000,4.9],
 ["Malika Yusupova","Pediatr","Toshkent",11,150000,4.9],["Sherzod Abdullayev","Nevrolog","Samarqand",16,170000,4.7],
 ["Nigora Tursunova","Ginekolog","Toshkent",13,180000,4.8],["Jasur Ergashev","Urolog","Buxoro",12,160000,4.6],
 ["Zarina Mirzayeva","Dermatolog","Toshkent",9,150000,4.7],["Otabek Nazarov","LOR","Andijon",15,130000,4.6],
 ["Feruza Qodirova","Oftalmolog","Samarqand",17,150000,4.8],["Rustam Ismoilov","Endokrinolog","Toshkent",18,200000,4.9],
 ["Gulnora Saidova","Stomatolog","Namangan",10,120000,4.7],["Akmal Hasanov","Ortoped","Farg‘ona",14,140000,4.6],
 ["Shaxnoza Aliyeva","Gastroenterolog","Toshkent",12,180000,4.8],["Davron Xolmatov","Terapevt","Nukus",8,90000,4.5],
 ["Madina Sobirova","Pediatr","Samarqand",10,110000,4.8],["Eldor Yo‘ldoshev","Kardiolog","Namangan",13,170000,4.7],
 ["Sevara Normatova","Ginekolog","Buxoro",16,160000,4.9],["Ilhom Beknazarov","Nevrolog","Toshkent",20,230000,4.9],
 ["Kamola Azizova","Terapevt","Qarshi",7,90000,4.5],["Anvar Sobirov","Terapevt","Andijon",11,100000,4.6]
];
const DOCS=DOCS_RAW.map((d,i)=>({id:"d"+(i+1),name:d[0],spec:d[1],city:d[2],exp:d[3],price:d[4],rating:d[5]}));
const MEDS=[
 {id:"m1",name:"Paratsetamol 500 mg",form:"Tabletka",group:"Isitma va og‘riq qoldiruvchi",rx:false,an:["m2"],info:"Isitma va yengil og‘riqda ishlatiladi. Sutkalik me’yordan oshirmang, jigar kasalligida shifokor bilan maslahatlashing."},
 {id:"m2",name:"Ibuprofen 200 mg",form:"Tabletka",group:"Yallig‘lanishga qarshi (NYaQV)",rx:false,an:["m1"],info:"Ovqatdan keyin ichiladi. Oshqozon yarasi, buyrak kasalligi va homiladorlikda faqat shifokor ruxsati bilan."},
 {id:"m3",name:"Loratadin 10 mg",form:"Tabletka",group:"Allergiyaga qarshi",rx:false,an:["m4"],info:"Allergik rinit va toshmada. Uyquchanlik kam chaqiradi, lekin haydovchilar ehtiyot bo‘lsin."},
 {id:"m4",name:"Setirizin 10 mg",form:"Tabletka",group:"Allergiyaga qarshi",rx:false,an:["m3"],info:"Kuniga bir marta ichiladi. Ba’zilarda uyquchanlik chaqirishi mumkin."},
 {id:"m5",name:"Omeprazol 20 mg",form:"Kapsula",group:"Oshqozon kislotasini kamaytiruvchi",rx:false,an:["m6"],info:"Odatda nonushtadan oldin ichiladi. Uzoq muddat ichishdan oldin shifokorga murojaat qiling."},
 {id:"m6",name:"Pantoprazol 20 mg",form:"Tabletka",group:"Oshqozon kislotasini kamaytiruvchi",rx:false,an:["m5"],info:"Jig‘ildon qaynashi va gastritda shifokor tavsiyasi bilan ishlatiladi."},
 {id:"m7",name:"Amoksitsillin 500 mg",form:"Kapsula",group:"Antibiotik",rx:true,an:[],info:"Antibiotik faqat shifokor tayinlaganda va belgilangan kurs bo‘yicha ichiladi. O‘zboshimchalik bilan ichmang."},
 {id:"m8",name:"Metformin 500 mg",form:"Tabletka",group:"Qandli diabetga qarshi",rx:true,an:[],info:"Faqat endokrinolog yoki terapevt tayinlagan dozada ichiladi."},
 {id:"m9",name:"Vitamin D3 2000 ME",form:"Kapsula",group:"Vitamin",rx:false,an:[],info:"Dozani qon tahlili (25-OH vitamin D) natijasiga qarab shifokor belgilagani ma’qul."},
 {id:"m10",name:"Aktivlangan ko‘mir 250 mg",form:"Tabletka",group:"Sorbent",rx:false,an:["m11"],info:"Yengil zaharlanish va ich ketishda yordam beradi. Boshqa dorilardan 1–2 soat farq bilan ichiladi."},
 {id:"m11",name:"Diosmektit kukun",form:"Sashe",group:"Sorbent",rx:false,an:["m10"],info:"Ich ketishda ishlatiladi. Ich ketishi 2 kundan oshsa yoki bolada bo‘lsa shifokorga murojaat qiling."}
];
const DISEASES=[
 {id:"k1",name:"Arterial gipertoniya",spec:"Kardiolog",about:"Qon bosimining doimiy ko‘tarilishi. Ko‘pincha sezilarli belgisiz kechadi, shuning uchun muntazam o‘lchash muhim.",sym:["Ensa sohasida bosh og‘rig‘i","Bosh aylanishi","Quloqda shovqin","Yurak tez urishi"],prev:["Tuzni kamaytirish (sutkasiga taxminan 5 g gacha)","Vazn nazorati va muntazam harakat","Chekmaslik, alkogolni cheklash","Bosimni uyda o‘lchab borish"],when:"Bosim takroran 140/90 dan yuqori bo‘lsa shifokorga boring. Bosim juda yuqori bo‘lib, ko‘krak og‘rig‘i, nutq buzilishi yoki kuchli bosh og‘rig‘i qo‘shilsa 103 ga qo‘ng‘iroq qiling."},
 {id:"k2",name:"Qandli diabet (2-tur)",spec:"Endokrinolog",about:"Qondagi glyukoza darajasi surunkali oshib ketadigan kasallik. Erta aniqlansa, asoratlarni kamaytirish mumkin.",sym:["Kuchli chanqash","Tez-tez siyish","Holsizlik","Ko‘rishning xiralashishi","Jarohatlarning sekin bitishi"],prev:["Sog‘lom vazn","Shirinlik va tez uglevodlarni kamaytirish","Kuniga kamida 30 daqiqa yurish","Yiliga bir marta qon glyukozasini tekshirish"],when:"Belgilar bor bo‘lsa yoki xavf omillari (ortiqcha vazn, oilada diabet, 40 yoshdan oshgan) bo‘lsa glyukoza va HbA1c tahlilidan o‘ting."},
 {id:"k3",name:"Gripp va ORVI",spec:"Terapevt",about:"Nafas yo‘llarining virusli infeksiyalari. Kuz-qish mavsumida ko‘p uchraydi.",sym:["Isitma","Tomoq og‘rig‘i","Yo‘tal","Burun bitishi","Mushaklarda og‘riq"],prev:["Har yili gripp emlashi","Qo‘llarni tez-tez yuvish","Xonani shamollatish","Kasal bo‘lsa uyda qolish"],when:"Isitma 3 kundan ortiq davom etsa, nafas qisilsa yoki ko‘krak og‘risa shifokorga murojaat qiling. Homilador, keksa va surunkali kasalligi borlar erta murojaat qilsin."},
 {id:"k4",name:"Gastrit",spec:"Gastroenterolog",about:"Oshqozon shilliq qavatining yallig‘lanishi.",sym:["Qorin yuqori qismida og‘riq yoki og‘irlik","Ko‘ngil aynishi","Jig‘ildon qaynashi"],prev:["Me’yorida va vaqtida ovqatlanish","Achchiq va juda yog‘li ovqatni kamaytirish","Chekish va alkogoldan voz kechish","Og‘riq qoldiruvchilarni ehtiyotkor ishlatish"],when:"Qon aralash qusish, qora rangli axlat, to‘satdan vazn yo‘qotish yoki kuchli og‘riq bo‘lsa darhol shifokorga boring."},
 {id:"k5",name:"Bronxial astma",spec:"Terapevt",about:"Nafas yo‘llarining surunkali yallig‘lanishi, nafas qisilishi hujumlari bilan kechadi.",sym:["Xirillagan nafas","Tunda yoki ertalab yo‘tal","Ko‘krakda siqilish hissi"],prev:["Allergen va tutundan uzoq bo‘lish","Shifokor tayinlagan ingalyatorni muntazam ishlatish","Hujum qo‘zg‘atuvchilarini kundalikda yozib borish"],when:"Ingalyatordan keyin ham hujum o‘tmasa yoki nafas olish juda qiyinlashsa 103 ga qo‘ng‘iroq qiling."},
 {id:"k6",name:"Temir tanqisligi anemiyasi",spec:"Terapevt",about:"Qonda gemoglobin kamayishi. Ayollar va bolalarda ko‘p uchraydi.",sym:["Holsizlik","Rangparlik","Sochning to‘kilishi","Bosh aylanishi"],prev:["Go‘sht, jigar, dukkaklilarni iste’mol qilish","Temirli ovqatni C vitaminiga boy mahsulotlar bilan birga yeyish"],when:"Avval umumiy qon tahlili va ferritin tekshiruvidan o‘ting. Temir preparatlarini shifokorsiz boshlamang."},
 {id:"k7",name:"Migren",spec:"Nevrolog",about:"Takroriy kuchli bosh og‘rig‘i hujumlari, ko‘pincha bir tomonlama.",sym:["Bir tomonlama urib turuvchi og‘riq","Yorug‘lik va shovqinga sezgirlik","Ko‘ngil aynishi"],prev:["Uyqu rejimiga rioya qilish","Qo‘zg‘atuvchilarni (stress, ayrim ovqatlar) aniqlash","Yetarli suv ichish"],when:"Birdan boshlangan eng kuchli bosh og‘rig‘i, nutq buzilishi, yuz qiyshayishi yoki qo‘lda kuchsizlik bo‘lsa 103 ga qo‘ng‘iroq qiling."},
 {id:"k8",name:"Bel og‘rig‘i va osteoxondroz",spec:"Nevrolog",about:"Umurtqa pog‘onasi bilan bog‘liq bel va bo‘yin og‘riqlari.",sym:["Bel yoki bo‘yinda og‘riq","Harakat cheklanishi","Oyoqqa yoki qo‘lga tarqaluvchi og‘riq"],prev:["Muntazam jismoniy mashqlar","Ish joyini to‘g‘ri sozlash","Uzoq vaqt bir xil holatda o‘tirmaslik"],when:"Oyoqda zaiflik, sezuvchanlik yo‘qolishi yoki siydik tutolmaslik bo‘lsa shoshilinch murojaat qiling."},
 {id:"k9",name:"Allergik rinit",spec:"LOR",about:"Allergenlarga burun shilliq qavatining reaksiyasi.",sym:["Hapshirish","Burundan suv oqishi","Ko‘z qichishi"],prev:["Allergenni aniqlash va undan qochish","Uyni nam latta bilan tozalash","Gullash mavsumida derazalarni yopiq tutish"],when:"Belgilar 2 haftadan ortiq davom etsa yoki uyquga xalaqit bersa shifokorga boring."},
 {id:"k10",name:"Pnevmoniya (zotiljam)",spec:"Terapevt",about:"O‘pka to‘qimasining yallig‘lanishi, odatda infeksiya sabab bo‘ladi.",sym:["Yuqori isitma","Balg‘amli yo‘tal","Nafas qisilishi","Ko‘krak og‘rig‘i"],prev:["Emlash","Chekmaslik","ORVI ni oxirigacha davolash"],when:"Shubha bo‘lsa kechiktirmay shifokorga boring, odatda ko‘krak rentgeni kerak bo‘ladi."},
 {id:"k11",name:"Tish kariesi",spec:"Stomatolog",about:"Tish emalining buzilishi va tishda teshik paydo bo‘lishi.",sym:["Tishda dog‘ yoki qora joy","Sovuq va issiqqa sezgirlik","Tish og‘rig‘i"],prev:["Kuniga 2 marta ftorli pasta bilan tozalash","Shirinlikni kamaytirish","Har 6 oyda tish ko‘rigi"],when:"Og‘riq yoki yuz shishishi bo‘lsa stomatologga erta boring, bu kasallik o‘z-o‘zidan o‘tmaydi."}
];
const TESTS=[
 {id:"t1",name:"Umumiy qon tahlili",prep:"Ertalab, 8 soat ovqatsiz (suv mumkin).",time:"Shu kuni",price:35000},
 {id:"t2",name:"Qon glyukozasi",prep:"8–10 soat och qoringa. Shirin ichimlik ichmang.",time:"Shu kuni",price:25000},
 {id:"t3",name:"Lipid profili (xolesterin)",prep:"9–12 soat och qoringa, bir kun avval alkogolsiz.",time:"1 kun",price:90000},
 {id:"t4",name:"HbA1c (glikirlangan gemoglobin)",prep:"Maxsus tayyorgarlik talab etilmaydi.",time:"1 kun",price:120000},
 {id:"t5",name:"Qalqonsimon bez gormoni (TSH)",prep:"Ertalab, ovqatdan oldin. Dori ichsangiz laborantga ayting.",time:"1–2 kun",price:70000},
 {id:"t6",name:"Ferritin va temir",prep:"8 soat och qoringa, ertalab.",time:"1–2 kun",price:110000},
 {id:"t7",name:"Vitamin D (25-OH)",prep:"Maxsus tayyorgarlik talab etilmaydi.",time:"2 kun",price:180000},
 {id:"t8",name:"Umumiy siydik tahlili",prep:"Ertalabki siydikning o‘rta porsiyasi, toza idishda.",time:"Shu kuni",price:30000},
 {id:"t9",name:"EKG",prep:"Tayyorgarlik kerak emas. Tinch holatda topshiring.",time:"Shu kuni",price:60000},
 {id:"t10",name:"Qorin bo‘shlig‘i UZI",prep:"6–8 soat ovqatsiz. 2–3 kun oldin gaz hosil qiluvchi ovqatlarni cheklang.",time:"Shu kuni",price:120000},
 {id:"t11",name:"Ko‘krak qafasi rentgeni",prep:"Metall taqinchoqlarni yechish. Homilador bo‘lsangiz oldindan ayting.",time:"Shu kuni",price:90000}
];
const ARTICLES=[
 {id:"a1",title:"Qon bosimini uyda to‘g‘ri o‘lchash",tag:"Yurak",min:3,body:["O‘lchashdan oldin 5 daqiqa tinch o‘tiring, orqangiz suyanchiqda, oyoqlaringiz yerda bo‘lsin. Qo‘l yurak balandligida, stol ustida turishi kerak.","O‘lchashdan 30 daqiqa avval kofe, choy ichmang va chekmang. Manjet o‘lchami qo‘lingizga mos bo‘lsin, aks holda ko‘rsatkich noto‘g‘ri chiqadi.","Birinchi o‘lchovdan keyin 1–2 daqiqa kutib, yana bir marta o‘lchang va ikkalasini yozib qo‘ying. Bir hafta davomida ertalab va kechqurun o‘lchab borsangiz, shifokor uchun aniq tasvir hosil bo‘ladi.","Bosim takroran 140/90 dan yuqori chiqsa, kardiolog yoki terapevtga murojaat qiling."]},
 {id:"a2",title:"Bolada isitma: ota-onalar nima qilishi kerak",tag:"Bolalar",min:4,body:["Bolada harorat 38 °C dan oshsa, avval holatiga qarang: o‘ynayaptimi, suyuqlik ichayaptimi, uxlayaptimi. Harorat raqamidan ko‘ra bolaning ahvoli muhimroq.","Yengil kiyintiring, xonani shamollating, ko‘p suyuqlik bering. Sovuq suv yoki spirt bilan artmang.","Isitma tushiruvchi dori dozasi bolaning vazniga bog‘liq, shuning uchun yo‘riqnoma yoki shifokor ko‘rsatmasiga amal qiling. Bolalarga aspirin berilmaydi.","Quyidagi hollarda darhol shifokorga boring: bola 3 oydan kichik, tutqanoq bo‘lgan, nafas qiyinlashgan, bosganda oqarmaydigan toshma chiqqan yoki isitma 3 kundan ortiq davom etgan."]},
 {id:"a3",title:"Qandli diabetning dastlabki belgilari",tag:"Endokrinologiya",min:4,body:["Doimiy chanqash, tez-tez siyish, sababsiz holsizlik, ko‘rishning xiralashishi va jarohatlarning sekin bitishi qondagi shakar oshganini ko‘rsatishi mumkin.","Xavf omillari: ortiqcha vazn, kam harakatlik, oilada diabet, 40 yoshdan oshish. Bunday odamlar yiliga bir marta tekshirilgani ma’qul.","Och qoringa olingan kapillyar qondagi glyukoza odatda 3,9–5,5 mmol/l oralig‘ida bo‘ladi. Natija yuqori chiqsa, o‘zingiz tashxis qo‘ymang, endokrinologga murojaat qiling va HbA1c tahlilini topshiring."]},
 {id:"a4",title:"Sog‘lom uyqu uchun 7 qoida",tag:"Turmush tarzi",min:3,body:["Kattalar uchun odatda 7–9 soat uyqu tavsiya etiladi.","Har kuni bir vaqtda yoting va turing, dam olish kunlarida ham.","Yotishdan 1 soat oldin telefon va televizor ekranlarini o‘chiring.","Tushdan keyin kofe va energetik ichimliklardan saqlaning.","Yotoqxona salqin, qorong‘i va tinch bo‘lsin.","Kechqurun og‘ir ovqat yemang.","Kun davomida harakat qiling, lekin yotishdan oldin og‘ir mashq qilmang.","Uyqusizlik bir necha hafta davom etsa, nevrologga murojaat qiling."]},
 {id:"a5",title:"Kuz-qishda gripp va ORVIdan saqlanish",tag:"Profilaktika",min:3,body:["Gripp emlashi har yili mavsum boshlanishida qilinadi va og‘ir kechish xavfini kamaytiradi. Ayniqsa keksalar, homiladorlar va surunkali kasalligi borlar uchun muhim.","Qo‘llarni sovun bilan 20 soniya yuving, yuzingizga qo‘l tekkizmang. Xonalarni kuniga bir necha marta shamollating.","Kasal bo‘lsangiz uyda qoling, boshqalarga yuqtirmaslik uchun niqob taqing. Ko‘p suyuqlik iching va dam oling.","Antibiotiklar virusga ta’sir qilmaydi. Ularni faqat shifokor tayinlaganda ichish kerak."]}
];
const SYMS=[
 {id:"s1",t:"Bosh og‘rig‘i",w:{Nevrolog:2,Terapevt:1}},{id:"s2",t:"Isitma",w:{Terapevt:2}},
 {id:"s3",t:"Yo‘tal",w:{Terapevt:2,LOR:1}},{id:"s4",t:"Tomoq og‘rig‘i",w:{LOR:3,Terapevt:1}},
 {id:"s5",t:"Ko‘krak og‘rig‘i",w:{Kardiolog:3,Terapevt:1},red:true},{id:"s6",t:"Nafas qisilishi",w:{Kardiolog:2,Terapevt:2},red:true},
 {id:"s7",t:"Qorin og‘rig‘i",w:{Gastroenterolog:3,Terapevt:1}},{id:"s8",t:"Ko‘ngil aynishi",w:{Gastroenterolog:2,Terapevt:1}},
 {id:"s9",t:"Teridagi toshma",w:{Dermatolog:3}},{id:"s10",t:"Holsizlik",w:{Terapevt:2,Endokrinolog:1}},
 {id:"s11",t:"Bosh aylanishi",w:{Nevrolog:2,Kardiolog:1,LOR:1}},{id:"s12",t:"Bel og‘rig‘i",w:{Nevrolog:2,Ortoped:2}},
 {id:"s13",t:"Tez-tez siyish",w:{Urolog:2,Endokrinolog:2}},{id:"s14",t:"Ko‘rishning xiralashishi",w:{Oftalmolog:3,Endokrinolog:1}},
 {id:"s15",t:"Kuchli chanqash",w:{Endokrinolog:3}},{id:"s16",t:"Tish og‘rig‘i",w:{Stomatolog:3}}
];

module.exports={SPECS,CITIES,DOCS,MEDS,DISEASES,TESTS,ARTICLES,SYMS};
