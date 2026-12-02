import type { LangCode } from '../types';
import { EN } from './companyCopyEn';
import { RU } from './companyCopyRu';
import { KK } from './companyCopyKk';

export interface CopySection {
  title: string;
  paragraphs?: string[];
  items?: [string, string][];
  closing?: string;
}

export interface CompanyCopy {
  about: { title: string; paragraphs: string[]; sections: CopySection[] };
  services: { title: string; sections: (CopySection & { id: string })[]; search: [string, string, string, string] };
  checkin: { intro: string; steps: [string, string][]; closingTitle: string; closing: string };
  help: { title: string; intro: string; faqs: [string, string][]; closingTitle: string; closing: string };
  booking: { title: string; paragraphs: string[]; sections: CopySection[] };
  preview: string;
}

export const BRAND_NAME = 'FlyToAspan by Infinitive Travel';
export const BRAND_LINE = 'From Aspan To The World.';

const TR: CompanyCopy = {
  about: {
    title: 'Hakkımızda',
    paragraphs: [
      'Her yolculuk yeni bir başlangıç, her seyahat keşfedilmeyi bekleyen yeni bir hikâyedir.',
      'FlyToAspan, seyahat etmeyi herkes için daha kolay, ulaşılabilir ve keyifli hale getirmek amacıyla oluşturulmuş uluslararası bir online seyahat platformudur.',
      "Türkiye ve Kazakistan'daki operasyonel yapılanmamızla, farklı ülkelerden seyahat severlere ulaşmayı ve dünya genelinde tercih edilen güvenilir seyahat markalarından biri olmayı hedefliyoruz.",
      "Seyahat sektöründeki 6 yıllık deneyimimiz ve Türkiye'de faaliyet gösteren Infinitive Travel markasının 3 yıllık geçmişinden aldığımız tecrübeyle, müşterilerimize profesyonel, hızlı ve ihtiyaçlarına uygun seyahat çözümleri sunuyoruz.",
      "FlyToAspan markamız, Türkiye'deki Infinitive Travel ve Kazakistan'da kayıtlı ИП FAINA TRAVEL operasyonlarının bir araya geldiği uluslararası hizmet anlayışıyla faaliyet göstermektedir.",
    ],
    sections: [
      { title: 'Hizmetlerimiz', paragraphs: ['FlyToAspan olarak seyahat planlamasının farklı ihtiyaçlarını tek bir platformda buluşturuyoruz.', 'Platformumuz üzerinden:'], items: [
        ['Uçak Bileti', 'Yurt içi ve yurt dışı uçuş seçeneklerini keşfetme ve seyahat planlama.'],
        ['Otel Rezervasyonu', 'Farklı destinasyonlarda konaklama alternatiflerini değerlendirme.'],
        ['Tur Paketleri', 'Yeni yerler keşfetmek ve unutulmaz deneyimler yaşamak isteyenler için farklı tur seçeneklerine ulaşma.'],
      ], closing: 'Platformumuzda yer almayan diğer seyahat hizmetleri ve özel talepleriniz için iletişim kanallarımız üzerinden bizimle bağlantı kurabilirsiniz.' },
      { title: 'Vizyonumuz', paragraphs: [
        'Türkiye ve Kazakistan başta olmak üzere dünya genelinde faaliyet alanını genişleten, yenilikçi teknolojileri benimseyen ve uluslararası seyahat sektöründe güvenilirliğiyle öne çıkan bir marka olmak.',
        'Dijital seyahat çözümlerimizle sınırları ortadan kaldırarak farklı ülkelerden insanların dünyayı daha kolay keşfetmelerine katkıda bulunmak.',
      ] },
      { title: 'Misyonumuz', paragraphs: [
        'Her müşterimizin seyahat ihtiyacına uygun çözümler geliştirmek; avantajlı seçenekler, kolay rezervasyon süreçleri ve müşteri odaklı hizmet anlayışımızla seyahat deneyimini daha erişilebilir hale getirmek.',
        'Teknolojiyi, sektörel deneyimimizi ve uluslararası operasyon gücümüzü bir araya getirerek seyahat planlamasının her aşamasında müşterilerimizin yanında olmak.',
      ] },
      { title: 'Neden FlyToAspan?', items: [
        ['6 Yıllık Sektör Deneyimi', 'Seyahat sektöründe edindiğimiz bilgi ve tecrübeyi her geçen gün geliştirerek müşterilerimize aktarıyoruz.'],
        ['Uluslararası Operasyon', "Türkiye ve Kazakistan'daki operasyonel yapılanmamızla uluslararası hizmet anlayışını benimsiyoruz."],
        ['Tek Platformda Seyahat Çözümleri', 'Uçak bileti, otel ve tur paketlerini tek bir platformda bir araya getiriyoruz.'],
        ['Kolay ve Hızlı Rezervasyon', 'Online platformumuz sayesinde seyahat seçeneklerine kolayca ulaşmanızı ve planlarınızı bulunduğunuz yerden oluşturmanızı sağlıyoruz.'],
        ['Müşteri Odaklı Yaklaşım', 'Her müşterimizin ihtiyaçlarını önemsiyor, seyahat süreçlerini mümkün olduğunca kolay ve konforlu hale getirmeyi amaçlıyoruz.'],
        ['Çok Dilli Uluslararası İletişim', 'Türkçe, İngilizce, Rusça ve Kazakça dil seçenekleriyle farklı ülkelerden müşterilerimize ulaşmayı hedefliyoruz.'],
      ] },
      { title: 'Geleceğe Birlikte Yolculuk', paragraphs: [
        'FlyToAspan olarak inanıyoruz ki seyahat etmek yalnızca bir yerden başka bir yere gitmek değildir. Yeni kültürler tanımak, farklı deneyimler yaşamak ve hayatımıza unutulmaz anılar katmaktır.',
        'Bu anlayışla kendimizi sürekli geliştiriyor, hizmet ağımızı genişletiyor ve uluslararası seyahat sektöründe güçlü bir marka olma yolunda ilerliyoruz.',
        'İster bir iş seyahati, ister aile tatili, ister yeni bir ülkeyi keşfetme hayali olsun; yolculuğunuzun her aşamasında size eşlik etmek istiyoruz.',
        'Seyahat planlarınız, özel talepleriniz ve diğer hizmetlerimiz hakkında bilgi almak için iletişim kanallarımız üzerinden bizimle bağlantı kurabilirsiniz.',
      ] },
    ],
  },
  services: {
    title: 'Hizmetlerimiz',
    search: ['Uçuş ara', 'Uçuş ara', 'Otel ara', 'Paket turları incele'],
    sections: [
      { id: 'yurt-ici', title: 'Yurt İçi Uçak Bileti', paragraphs: [
        "Türkiye ve Kazakistan'daki seyahatlerinizde FlyToAspan yanınızda!",
        "FlyToAspan üzerinden Türkiye ve Kazakistan'daki havayollarının yurt içi uçuşlarını kolayca arayabilir, farklı havayollarının uçuşlarını ve fiyatlarını karşılaştırabilir, seyahatinize en uygun bileti online olarak satın alabilirsiniz.",
        'Ekonomik, esnek ve farklı bagaj hakları sunan bilet seçeneklerini inceleyerek ihtiyaçlarınıza ve bütçenize en uygun uçuşu seçebilirsiniz.',
        'Kullanıcı dostu rezervasyon sistemimiz sayesinde uçuş arama, karşılaştırma ve satın alma işlemlerinizi hızlı ve pratik bir şekilde gerçekleştirebilirsiniz.',
        "FlyToAspan ile Türkiye ve Kazakistan'ı keşfetmek artık daha kolay!",
      ] },
      { id: 'yurt-disi', title: 'Yurt Dışı Uçak Bileti', paragraphs: [
        'Dünyanın dört bir yanına uzanan yolculuklarınız FlyToAspan ile başlıyor!',
        'FlyToAspan üzerinden dünyanın farklı ülkelerine uçuş gerçekleştiren havayollarının tarifeli seferlerini kolayca arayabilir, farklı havayollarının uçuşlarını ve fiyatlarını karşılaştırabilirsiniz.',
        'Direkt ve aktarmalı uçuş seçeneklerini inceleyerek seyahat planınıza, zamanınıza ve bütçenize en uygun bileti seçebilirsiniz.',
        'Uluslararası uçuş arama sistemimiz sayesinde farklı destinasyonlara ait uçuş alternatiflerine ulaşabilir, fiyatları USD, EUR, TRY, KZT gibi farklı para birimlerinde görüntüleyebilir ve online olarak güvenle rezervasyonunuzu tamamlayabilirsiniz.',
        'İster iş seyahati ister tatil, ister yeni keşifler için olsun; FlyToAspan dünyanın dört bir yanındaki yolculuklarınızda yanınızda.',
        'FlyToAspan ile sınırları aşın, dünyayı keşfedin!',
      ] },
      { id: 'otel', title: 'Otel Rezervasyonları', paragraphs: [
        "Dünyanın dört bir yanında konforlu konaklama seçenekleri FlyToAspan'da!",
        'FlyToAspan üzerinden dünyanın farklı destinasyonlarındaki otelleri keşfedebilir, konaklama seçeneklerini inceleyebilir ve bütçenize uygun otelleri fiyatlarına göre karşılaştırabilirsiniz.',
        'İster kısa bir şehir gezisi ister uzun süreli bir tatil planlıyor olun, seyahatinize uygun konaklama alternatiflerini kolayca bulabilirsiniz.',
        'Kullanıcı dostu rezervasyon sistemimiz sayesinde otel arama ve rezervasyon işlemlerinizi online olarak gerçekleştirebilirsiniz.',
        'Bazı otel rezervasyonları anında onaylanırken, bazı rezervasyonlar tesisin müsaitlik durumu ve onay prosedürlerine bağlı olarak ek onay süreci gerektirebilir. Rezervasyon durumunuz hakkında gerekli bilgilendirme tarafınıza iletilir.',
        'FlyToAspan ile dünyanın her köşesinde size uygun bir konaklama seçeneği keşfedin!',
      ] },
      { id: 'tur', title: 'Tur Paketleri', paragraphs: [
        "Kazakistan'dan dünyanın farklı destinasyonlarına uzanan unutulmaz yolculuklar FlyToAspan ile başlıyor!",
        'FlyToAspan olarak Kazakistan çıkışlı uluslararası tur paketleriyle misafirlerimize farklı ülkeleri keşfetme fırsatı sunuyoruz.',
        'Özenle hazırlanan tur programlarımız kapsamında farklı destinasyonlara yönelik grup turları ve bireysel katılıma uygun seyahat seçenekleri bulabilirsiniz.',
        'Hazır tur paketlerimiz sayesinde seyahat programınızı önceden planlayabilir, tur içeriğini ve fiyat seçeneklerini inceleyerek size uygun tatili seçebilirsiniz.',
        'Yeni kültürler tanımak, farklı şehirler keşfetmek ve unutulmaz anılar biriktirmek isteyen herkesi FlyToAspan ile dünyayı keşfetmeye davet ediyoruz.',
        "Kazakistan'dan dünyaya açılan yolculuğunuz FlyToAspan ile başlasın!",
      ] },
    ],
  },
  checkin: {
    intro: 'FlyToAspan olarak seyahat öncesi işlemlerinizi kolaylaştırmak ve havalimanındaki hazırlık sürecinizi daha konforlu hale getirmek için online check-in seçenekleri sunuyoruz.',
    steps: [
      ['Tarifeli Uçuşlarda Kendi Check-In İşleminizi Yapın', 'Tarifeli uçuşlarınız için online check-in işleminizi kendiniz gerçekleştirmek isterseniz, ilgili havayolunun resmî web sitesine yönlendirilirsiniz. Check-in işleminizi doğrudan havayolu üzerinden kolayca tamamlayabilirsiniz.'],
      ['FlyToAspan Online Check-In Hizmeti', 'Bilet satın alma sırasında online check-in ek hizmetimizi tercih ettiğiniz takdirde, check-in işleminiz ekibimiz tarafından gerçekleştirilir. Rezervasyon esnasında ilettiğiniz yolcu ve pasaport bilgileriniz kullanılarak işlemleriniz tamamlanır ve biniş kartınız e-posta adresinize gönderilir.'],
      ['Charter Uçuşlarda Check-In Desteği', 'Charter uçuşlarınız için online check-in ek hizmetimizi satın almanız durumunda WhatsApp müşteri hizmetleri kanalımız üzerinden size destek sağlıyoruz. Check-in işlemlerinizin gerçekleştirilmesine yardımcı oluyor ve biniş kartı sürecinizde size rehberlik ediyoruz.'],
    ],
    closingTitle: 'Seyahatinize Bir Adım Daha Yakın',
    closing: 'FlyToAspan ile seyahat hazırlıklarınızı kolaylaştırın, işlemlerinizi pratik bir şekilde tamamlayın ve yolculuğunuza gönül rahatlığıyla hazırlanın.',
  },
  help: {
    title: 'Yardım & Sıkça Sorulan Sorular',
    intro: 'FlyToAspan olarak seyahat planlamanızın her aşamasında yanınızdayız. Bilet satın alma, ödeme, rezervasyon, iptal ve değişiklik işlemleriyle ilgili merak ettiğiniz soruların yanıtlarını aşağıda bulabilirsiniz.',
    faqs: [
      ['Bagaj hakkımı nereden görebilirim?', 'Bagaj hakkı havayoluna, uçuşa ve seçtiğiniz bilet paketine göre değişir. Rezervasyondan önce paket koşullarını, bilet aldıysanız rezervasyon belgenizi kontrol edin.'],
      ['FlyToAspan üzerinden nasıl rezervasyon yapabilirim?', 'Web sitemiz üzerinden online olarak uçak bileti, otel ve tur paketi rezervasyonu oluşturabilirsiniz. Ayrıca WhatsApp, telefon, e-posta ve diğer iletişim kanallarımız aracılığıyla da rezervasyon talebinde bulunabilirsiniz.'],
      ['Hangi ödeme yöntemlerini kullanabilirim?', 'Uluslararası bankacılık sistemleri üzerinden gerçekleştirilen kredi kartı ve banka kartı ödemelerinin yanı sıra havale ve EFT seçeneklerini de kullanabilirsiniz. Kullanılabilir ödeme yöntemleri işlem ve ülkeye göre değişiklik gösterebilir.'],
      ['Biletim bana nasıl ulaştırılır?', 'Satın alma işleminiz tamamlandıktan sonra uçak biletiniz, rezervasyon sırasında bildirdiğiniz e-posta adresine gönderilir.'],
      ['Biletimi iptal edebilir veya değiştirebilir miyim?', 'Uçak biletinizin iptal ve değişiklik koşulları ilgili havayolunun ücret kurallarına ve satın aldığınız biletin şartlarına bağlıdır. İptal veya değişiklik taleplerinizi web sitemiz ya da WhatsApp destek hattımız üzerinden bize iletebilirsiniz.'],
      ['FlyToAspan üzerinden hangi hizmetleri satın alabilirim?', 'FlyToAspan üzerinden yurt içi ve yurt dışı uçak biletleri, otel rezervasyonları ve tur paketleri satın alabilirsiniz.'],
      ['Online check-in hizmeti sunuyor musunuz?', 'Evet. Tarifeli uçuşlarda havayolunun resmî web sitesine yönlendirme seçeneğimiz bulunmaktadır. Ayrıca satın alma sırasında online check-in ek hizmetini tercih edebilir, check-in işleminizin FlyToAspan tarafından gerçekleştirilmesini sağlayabilirsiniz. Charter uçuşlarda ise ek hizmet satın alan yolcularımıza WhatsApp üzerinden destek sunuyoruz.'],
      ['FlyToAspan müşteri hizmetlerine nasıl ulaşabilirim?', 'Sorularınız, rezervasyon talepleriniz ve seyahat işlemleriniz için WhatsApp, telefon, e-posta ve web sitemizde bulunan diğer iletişim kanallarımız üzerinden bize ulaşabilirsiniz.'],
      ['FlyToAspan hangi ülkelerde hizmet veriyor?', "FlyToAspan'ın öncelikli hizmet pazarları Türkiye ve Kazakistan'dır. Bununla birlikte uluslararası seyahat ihtiyaçlarına yönelik hizmet sunmayı ve dünya genelindeki yolculara ulaşmayı hedefliyoruz."],
      ['Rezervasyonumla ilgili özel bir talepte bulunabilir miyim?', 'Evet. Seyahatinizle ilgili özel taleplerinizi müşteri hizmetleri kanallarımız üzerinden bize iletebilirsiniz. Talebiniz ilgili havayolu, otel veya hizmet sağlayıcısının koşulları doğrultusunda değerlendirilir.'],
    ],
    closingTitle: 'FlyToAspan Her Zaman Yanınızda',
    closing: 'Seyahatinizle ilgili sorularınız veya desteğe ihtiyaç duyduğunuz herhangi bir konuda bizimle iletişime geçebilirsiniz.',
  },
  booking: {
    title: 'Bilet İşlemleri ve İptal',
    paragraphs: [
      'Seyahat planlarınızda değişiklik mi oldu? FlyToAspan olarak bilet işlemlerinizde size destek oluyoruz.',
      'FlyToAspan üzerinden satın aldığınız uçak biletleriyle ilgili iptal, tarih değişikliği ve isim düzeltme taleplerinizi web sitemiz veya WhatsApp müşteri hizmetleri kanalımız üzerinden kolayca iletebilirsiniz.',
    ],
    sections: [
      { title: 'Tarifeli Uçuşlarda', paragraphs: ['Tarifeli uçuşlara ait iptal, iade ve değişiklik işlemleri ilgili havayolunun bilet ücret kuralları ve uygulamaları doğrultusunda gerçekleştirilir.'] },
      { title: 'Charter Uçuşlarda', paragraphs: ['Charter uçuşlara ait iptal, iade ve değişiklik işlemlerinde ilgili tur operatörünün belirlediği kurallar ve koşullar esas alınır.'] },
      { title: 'İşlem ve Hizmet Bedeli', paragraphs: [
        'FlyToAspan, bilet iptali ve değişiklik talepleriniz için ayrıca bir hizmet veya işlem bedeli talep etmez. Bununla birlikte havayolu veya tur operatörü tarafından uygulanabilecek ücretler ve kesintiler ilgili kurallara tabidir.',
        'Tüm talepleriniz için müşteri hizmetleri ekibimizle iletişime geçebilir, işlemlerinizin takibini sağlayabilirsiniz.',
        'FlyToAspan ile seyahat öncesinde ve sonrasında yanınızdayız.',
      ] },
    ],
  },
  preview: 'FlyToAspan ön izleme modunda. Online ödeme, gerçek rezervasyon ve ücretli check-in hizmeti henüz açık değil.',
};

export const COMPANY_COPY: Record<LangCode, CompanyCopy> = { TR, EN, RU, KK };
