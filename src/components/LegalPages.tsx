import React from 'react';
import {
  ShieldCheck,
  FileText,
  Lock,
  Cookie,
  RotateCcw,
  MailCheck,
  ArrowLeft,
  Phone,
} from 'lucide-react';
import { PHONE_DISPLAY } from '../i18n/translations';
import { LangCode, LegalDocKey } from '../types';

interface LegalPagesProps {
  lang?: LangCode;
  activeDoc: LegalDocKey;
  onSelectDoc: (doc: LegalDocKey) => void;
  onBackHome: () => void;
}

interface LegalSectionContent {
  heading: string;
  paragraphs: string[];
  subSections?: Array<{ title: string; body: string }>;
  bullets?: Array<{ label: string; text: string }>;
  closing?: string;
}

const LEGAL_UI: Record<
  LangCode,
  {
    back: string;
    eyebrow: string;
    title: string;
    tabs: Record<LegalDocKey, string>;
    contactTitle: string;
    contactSub: string;
    contactNote: string;
    docs: Record<LegalDocKey, LegalSectionContent>;
  }
> = {
  TR: {
    back: 'Ana Sayfaya Dön',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · RESMİ SÖZLEŞMELER & KVKK',
    title: 'Yasal Bilgilendirme, KVKK ve Satış Sözleşmeleri',
    tabs: {
      terms: 'Kullanım Koşulları & Mesafeli Satış',
      kvkk: 'KVKK & Gizlilik Aydınlatma Metni',
      refund: 'İptal, İade ve Değişiklik Koşulları',
      commercial: 'Ticari Elektronik İleti Onayı',
      cookies: 'Çerez (Cookie) Politikası',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Hukuk & Müşteri İlişkileri',
    contactSub: 'Almatı, Kazakistan & İstanbul, Türkiye · info@flytoaspan.com',
    contactNote: 'Resmi şirket ve Kazakistan tescil bilgileri güncellenecektir.',
    docs: {
      terms: {
        heading: '1. Kullanım Koşulları ve Mesafeli Hizmet / Bilet Satış Sözleşmesi',
        paragraphs: [
          `İşbu sözleşme, bir tarafta FlyToAspan by Infinitive Travel (Kazakistan ve uluslararası seyahat standartlarında faaliyet gösteren seyahat platformu, İletişim: ${PHONE_DISPLAY}, E-posta: info@flytoaspan.com) ile diğer tarafta FlyToAspan web sitesi üzerinden uçak bileti, otel konaklaması veya paket tur satın alan Yolcu / Tüketici arasında elektronik ortamda akdedilmiştir.`,
        ],
        subSections: [
          {
            title: '1.1. Hizmetin Niteliği ve Biletleme',
            body: 'FlyToAspan; ulusal ve uluslararası havayollarının (THY, Pegasus, AJet, SunExpress, Air Astana, FlyArystan, Lufthansa, Emirates vb.), konaklama tesislerinin ve paket tur operatörlerinin tarifeli/charter seferlerini GDS ve XML sistemleri üzerinden anlık olarak listeleyen ve biletleme aracılık hizmeti sunan dijital seyahat platformudur.',
          },
          {
            title: '1.2. Fiyatlandırma ve 3D Secure Ödeme Güvenliği',
            body: 'Ekranda görüntülenen toplam bilet, otel veya paket tur bedeline ilgili vergiler ve acente hizmet bedeli (Service Fee) dahildir. Tüm ödemeler 256-Bit SSL şifreleme ve banka 3D Secure doğrulaması ile tahsil edilir; kredi kartı numarası ve CVV bilgileri hiçbir şekilde FlyToAspan sunucularında saklanmaz.',
          },
        ],
      },
      kvkk: {
        heading: '2. 6698 Sayılı Kişisel Verilerin Korunması Kanunu (KVKK) ve GDPR Aydınlatma Metni',
        paragraphs: [
          'FlyToAspan by Infinitive Travel ("Veri Sorumlusu") olarak, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") ve Avrupa Birliği Genel Veri Koruma Tüzüğü ("GDPR") kapsamında kişisel verilerinizin güvenliğine en üst düzeyde önem veriyoruz.',
        ],
        bullets: [
          {
            label: 'Kimlik ve Seyahat Belgeleri',
            text: 'Ad, soyad, doğum tarihi, uyruk, T.C. Kimlik Numarası veya Pasaport numarası (yalnızca havayolu PNR/E-Bilet kesimi ve otel/paket tur rezervasyonunun resmi olarak oluşturulması amacıyla işlenir).',
          },
          {
            label: 'İletişim Bilgileri',
            text: 'E-posta adresi ve cep telefonu numarası (PNR kodu, E-Bilet PDF belgesi, uçuş rötar/kapı bildirimleri ve tur operasyon bilgilerinin iletilmesi amacıyla).',
          },
          {
            label: 'İşlem Güvenliği',
            text: 'IP adresi, oturum logları ve yasal erişim kayıtları.',
          },
        ],
        closing:
          'Kimlik ve pasaport numaralarınız sunucu veritabanında uygulama katmanı AES-256-GCM şifreleme ile saklanır; şifreleme anahtarları koddan ve veritabanından ayrı yönetilir. KVKK Madde 11 kapsamındaki veri erişim, düzeltme ve silme taleplerinizi Üye Panelinizdeki "Güvenlik & KVKK" sekmesinden veya info@flytoaspan.com adresinden iletebilirsiniz. (Not: Bu metin canlı satış öncesi işletmenin güncel veri envanteri ve sözleşmeli tedarikçi listesiyle hukuki son onaya sunulacaktır.)',
      },
      refund: {
        heading: '3. Bilet İptal, İade ve Değişiklik Koşulları',
        paragraphs: [
          'Uçak bileti iptal, iade ve tarih/saat değişikliği işlemleri, satın alınan biletin tarife sınıfına (Eco Fly, Extra Fly, Prime Fly, Business Class) ve ilgili havayolunun resmi kurallarına tabidir:',
        ],
        bullets: [
          {
            label: 'Eco Fly (Promosyon / Ekonomik Paket)',
            text: 'Havayolu kuralları gereği genellikle iade edilemez; uçuşa belirli bir süre kalana kadar ücret farkı ve ceza bedeli ödenerek değişiklik yapılabilir.',
          },
          {
            label: 'Extra Fly & Prime Fly',
            text: 'Esnek değişiklik ve kesintili/tam iade hakkı sunar. Paket seçimi sırasında her uçuş kartının altında iade ve değişiklik şartları şeffaf biçimde yazılıdır.',
          },
          {
            label: 'Business Class',
            text: 'Kalkış öncesine kadar ücretsiz değişiklik ve kesintisiz iade ayrıcalığı sağlar.',
          },
          {
            label: 'Paket Tur & Otel İptali',
            text: 'İlgili otel veya tur operatörünün ücretsiz iptal süresi içinde yapılan iptallerde kesintisiz iade sağlanır.',
          },
        ],
        closing: `İptal veya değişiklik talebinizi üst menüdeki Bilet İşlemleri (PNR Sorgulama) ekranından veya 7/24 ${PHONE_DISPLAY} destek hattımızdan anında gerçekleştirebilirsiniz.`,
      },
      commercial: {
        heading: '4. 6563 Sayılı Kanun Kapsamında Ticari Elektronik İleti Onayı',
        paragraphs: [
          'Üyelik veya bilet satın alma aşamasında açık rıza vermeniz halinde; FlyToAspan tarafından sunulan indirim kuponları (örn. ASPAN350, SKYALA18), erken rezervasyon otel fırsatları ve fiyat alarmı bildirimleri SMS, WhatsApp veya e-posta kanalıyla tarafınıza iletilebilir.',
          'Ticari ileti izninizi dilediğiniz zaman Üye Panelinizden veya gelen iletilerdeki ücretsiz ret bağlantısından tek tıkla iptal edebilirsiniz. (Bilet PNR ve uçuş bilgilendirme mesajları bilgilendirme amaçlı olup ticari ileti kapsamında değildir.)',
        ],
      },
      cookies: {
        heading: 'Çerezler ve tarayıcı kayıtları',
        paragraphs: ['Siteye ait aşağıdaki kayıtları kullanıyoruz. Analitik isteğe bağlıdır. Alt menüdeki Çerez tercihleri bölümünden seçiminizi her zaman değiştirebilirsiniz.'],
        bullets: [
          { label: 'Güvenli oturum · __Host-flytoaspan_session', text: 'Giriş yaptığınızda oturumunuzu açık tutan birinci taraf çerezi. En fazla 7 gün.' },
          { label: 'Site tercihleri · flytoaspan_lang_v1, flytoaspan_currency_v1, flytoaspan_recent_searches_v1', text: 'Dil, para birimi ve son aramaları hatırlayan tarayıcı kayıtları. Tarayıcı verileri temizlenene kadar saklanır.' },
          { label: 'Açılış ekranı · flytoaspan_splash_seen', text: 'Açılış ekranının tekrar gösterilmesini önleyen, sekme oturumu boyunca tutulan tarayıcı kaydı.' },
          { label: 'Rıza tercihi · flytoaspan_cookie_preference_v2', text: 'Analitik seçiminizi hatırlayan tarayıcı kaydı. Tercihiniz değiştirilene veya tarayıcı verileri temizlenene kadar saklanır.' },
          { label: 'İsteğe bağlı analitik · flytoaspan_anon_sid', text: 'İzin verirseniz site kullanımını ölçmek için olayları bir sekme oturumunda ilişkilendiren tarayıcı kaydı. İzni geri aldığınızda veya sekme oturumu bittiğinde silinir.' },
        ],
      },
    },
  },
  EN: {
    back: 'Back to Homepage',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · LEGAL POLICIES & PRIVACY',
    title: 'Legal Notice, Privacy (KVKK/GDPR) & Terms',
    tabs: {
      terms: 'Terms of Use & Distance Sales',
      kvkk: 'Privacy & Data Protection (KVKK / GDPR)',
      refund: 'Cancellation, Refund & Change Policy',
      commercial: 'Commercial Electronic Message Consent',
      cookies: 'Cookie Policy',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Legal & Customer Relations',
    contactSub: 'Almaty, Kazakhstan & Istanbul, Turkey · info@flytoaspan.com',
    contactNote: 'Official corporate & Kazakhstan registration details are maintained by Infinitive Travel.',
    docs: {
      terms: {
        heading: '1. Terms of Use & Distance Travel Sales Agreement',
        paragraphs: [
          `This agreement is concluded electronically between FlyToAspan by Infinitive Travel (operating under Kazakhstan and international travel standards, Contact: ${PHONE_DISPLAY}, E-Mail: info@flytoaspan.com) and the Passenger / Customer purchasing flights, hotels, transfers, or package tours via the FlyToAspan platform.`,
        ],
        subSections: [
          {
            title: '1.1. Scope of Services & Ticketing',
            body: 'FlyToAspan is a digital travel platform aggregating scheduled and charter fares from domestic and international airlines (Turkish Airlines, Pegasus, AJet, SunExpress, Air Astana, FlyArystan, Lufthansa, Emirates, etc.), hotels, and tour operators via GDS and XML integrations.',
          },
          {
            title: '1.2. Pricing & 3D Secure Payment Protection',
            body: 'The total price displayed includes applicable taxes and agency service fees. All card transactions are processed through 256-Bit SSL encryption and bank 3D Secure verification; credit card numbers and CVV codes are never stored on FlyToAspan servers.',
          },
        ],
      },
      kvkk: {
        heading: '2. Privacy Notice & Data Protection (KVKK / GDPR)',
        paragraphs: [
          'As FlyToAspan by Infinitive Travel ("Data Controller"), we protect your personal data in strict compliance with applicable data protection laws (KVKK and EU GDPR).',
        ],
        bullets: [
          {
            label: 'Identity & Travel Documents',
            text: 'Full name, date of birth, nationality, National ID or Passport details (processed exclusively for issuing airline PNR/E-Tickets and hotel or tour reservations).',
          },
          {
            label: 'Contact Details',
            text: 'Email address and mobile number (used to deliver PNR codes, E-Ticket PDFs, schedule alerts, and operational support).',
          },
          {
            label: 'Security Logs',
            text: 'IP address, session audit records, and legally required access logs.',
          },
        ],
        closing:
          'Identity and passport fields are protected with modern encryption standards. You may submit access, correction, or deletion requests at any time via info@flytoaspan.com.',
      },
      refund: {
        heading: '3. Cancellation, Refund & Change Policy',
        paragraphs: [
          'Flight ticket cancellations, refunds, and schedule changes are governed by the fare family selected (Eco Fly, Extra Fly, Prime Fly, Business Class) and the operating airline’s official fare rules:',
        ],
        bullets: [
          {
            label: 'Eco Fly (Economy Saver)',
            text: 'Typically non-refundable per airline rules; date changes may be permitted for a fee plus fare difference prior to departure.',
          },
          {
            label: 'Extra Fly & Prime Fly',
            text: 'Offer flexible changes and partial or full refunds as clearly displayed under each fare card during booking.',
          },
          {
            label: 'Business Class',
            text: 'Includes complimentary schedule changes and full refund privileges prior to departure.',
          },
          {
            label: 'Package Tour & Hotel Cancellations',
            text: 'Full refunds apply when cancelled within the supplier’s free-cancellation window.',
          },
        ],
        closing: `You can submit cancellation or change requests via Manage Booking (PNR Lookup) or our 24/7 support desk at ${PHONE_DISPLAY}.`,
      },
      commercial: {
        heading: '4. Commercial Electronic Message Consent',
        paragraphs: [
          'With your explicit consent during registration or checkout, FlyToAspan may send promo codes (e.g., ASPAN350, SKYALA18), early-booking hotel offers, and price alert notifications via SMS, WhatsApp, or email.',
          'You may opt out of marketing messages at any time from your Account Panel or via the unsubscribe link. Transactional PNR and flight notifications are operational and unaffected.',
        ],
      },
      cookies: {
        heading: 'Cookies and browser storage',
        paragraphs: ['We use the first-party records below. Analytics is optional. You can change your choice at any time under Cookie preferences in the footer.'],
        bullets: [
          { label: 'Secure session · __Host-flytoaspan_session', text: 'First-party cookie that keeps you signed in for up to 7 days.' },
          { label: 'Site preferences · flytoaspan_lang_v1, flytoaspan_currency_v1, flytoaspan_recent_searches_v1', text: 'Browser records that remember your language, currency and recent searches until browser data is cleared.' },
          { label: 'Opening screen · flytoaspan_splash_seen', text: 'Browser storage that avoids showing the opening screen again during the tab session.' },
          { label: 'Consent choice · flytoaspan_cookie_preference_v2', text: 'Browser storage that remembers your analytics choice until you update it or clear browser data.' },
          { label: 'Optional analytics · flytoaspan_anon_sid', text: 'With permission, this browser record groups site usage events for the tab session. It is removed when you withdraw permission or the tab session ends.' },
        ],
      },
    },
  },
  RU: {
    back: 'На главную',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · ПРАВОВАЯ ИНФОРМАЦИЯ',
    title: 'Правовая информация, защита данных и условия',
    tabs: {
      terms: 'Условия использования',
      kvkk: 'Защита персональных данных (KVKK / GDPR)',
      refund: 'Отмена, возврат и обмен билетов',
      commercial: 'Согласие на рассылку',
      cookies: 'Политика файлов Cookie',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Юридический отдел и поддержка',
    contactSub: 'Алматы, Казахстан и Стамбул, Турция · info@flytoaspan.com',
    contactNote: 'Официальные регистрационные данные компании обновляются Infinitive Travel.',
    docs: {
      terms: {
        heading: '1. Условия использования и договор оказания туристических услуг',
        paragraphs: [
          `Настоящее соглашение заключается в электронной форме между платформой FlyToAspan by Infinitive Travel (работающей по стандартам Казахстана и международной авиации, тел.: ${PHONE_DISPLAY}, E-mail: info@flytoaspan.com) и Пассажиром / Клиентом, оформляющим авиабилеты, отели или пакетные туры на сайте.`,
        ],
        subSections: [
          {
            title: '1.1. Характер услуг и оформление билетов',
            body: 'FlyToAspan — цифровая тревел-платформа, агрегирующая регулярные и чартерные рейсы авиакомпаний (Turkish Airlines, Air Astana, Pegasus, FlyArystan, SCAT, Lufthansa, Emirates и др.), отели и пакетные туры через системы GDS и XML.',
          },
          {
            title: '1.2. Ценообразование и безопасность 3D Secure',
            body: 'Отображаемая итоговая стоимость включает сборы и сервисный сбор агентства. Все платежи проходят с шифрованием 256-Bit SSL и подтверждением 3D Secure; данные банковских карт и CVV никогда не хранятся на серверах FlyToAspan.',
          },
        ],
      },
      kvkk: {
        heading: '2. Политика конфиденциальности и защита персональных данных (KVKK / GDPR)',
        paragraphs: [
          'FlyToAspan by Infinitive Travel («Оператор данных») обеспечивает высокий уровень защиты персональных данных в соответствии с международными стандартами KVKK и GDPR.',
        ],
        bullets: [
          {
            label: 'Паспортные и идентификационные данные',
            text: 'Имя, фамилия, дата рождения, гражданство, номер паспорта или удостоверения личности (используются исключительно для выписки PNR/авиабилетов и бронирования отелей/туров).',
          },
          {
            label: 'Контактные данные',
            text: 'Электронная почта и номер телефона (для отправки кода PNR, PDF-маршрутной квитанции и уведомлений о рейсе).',
          },
          {
            label: 'Журналы безопасности',
            text: 'IP-адрес, журналы сессий и обязательные технические логи доступа.',
          },
        ],
        closing:
          'Паспортные данные хранятся с применением современного шифрования. Запросы на доступ, исправление или удаление данных можно направлять на info@flytoaspan.com.',
      },
      refund: {
        heading: '3. Условия отмены, возврата и обмена билетов',
        paragraphs: [
          'Отмена, возврат и изменение даты/времени вылета регулируются выбранным тарифным пакетом (Eco Fly, Extra Fly, Prime Fly, Business Class) и официальными правилами авиакомпании:',
        ],
        bullets: [
          {
            label: 'Eco Fly (Базовый эконом)',
            text: 'Как правило, невозвратный по правилам перевозчика; обмен возможен со штрафом и доплатой разницы тарифа.',
          },
          {
            label: 'Extra Fly и Prime Fly',
            text: 'Предусматривают гибкий обмен и частичный или полный возврат согласно условиям, указанным в карточке тарифа.',
          },
          {
            label: 'Business Class',
            text: 'Бесплатное изменение даты и полный возврат до вылета.',
          },
          {
            label: 'Отмена отелей и туров',
            text: 'При отмене в период бесплатной аннуляции поставщика возврат выполняется в полном объёме.',
          },
        ],
        closing: `Запрос на обмен или возврат можно оформить в разделе «Мои билеты» (по PNR) или через круглосуточную поддержку ${PHONE_DISPLAY}.`,
      },
      commercial: {
        heading: '4. Согласие на получение информационных и рекламных рассылок',
        paragraphs: [
          'При вашем явном согласии FlyToAspan может направлять промокоды (например, ASPAN350, SKYALA18), спецпредложения по отелям и уведомления о снижении цен через SMS, WhatsApp или E-mail.',
          'Вы можете отписаться от рассылки в любой момент в личном кабинете или по ссылке в письме. Сервисные уведомления по PNR и вылету не относятся к рекламе.',
        ],
      },
      cookies: {
        heading: 'Файлы cookie и данные браузера',
        paragraphs: ['Мы используем перечисленные ниже собственные записи. Аналитика необязательна. Вы можете изменить свой выбор в разделе «Настройки cookie» внизу сайта.'],
        bullets: [
          { label: 'Безопасный сеанс · __Host-flytoaspan_session', text: 'Собственный файл cookie для сохранения входа до 7 дней.' },
          { label: 'Настройки сайта · flytoaspan_lang_v1, flytoaspan_currency_v1, flytoaspan_recent_searches_v1', text: 'Данные языка, валюты и недавних поисков хранятся до очистки данных браузера.' },
          { label: 'Начальный экран · flytoaspan_splash_seen', text: 'Запись предотвращает повторный показ начального экрана в течение сеанса вкладки.' },
          { label: 'Выбор согласия · flytoaspan_cookie_preference_v2', text: 'Выбор сохраняется до его изменения или очистки данных браузера.' },
          { label: 'Необязательная аналитика · flytoaspan_anon_sid', text: 'С вашего разрешения запись связывает события использования сайта в сеансе вкладки. Она удаляется при отзыве согласия или завершении сеанса вкладки.' },
        ],
      },
    },
  },
  KK: {
    back: 'Басты бетке оралу',
    eyebrow: 'FLYTOASPAN BY INFINITIVE TRAVEL · РЕСМИ ШАРТТАР МЕН ҚҰПИЯЛЫЛЫҚ',
    title: 'Құқықтық ақпарат, деректерді қорғау және шарттар',
    tabs: {
      terms: 'Пайдалану шарттары',
      kvkk: 'Дербес деректерді қорғау (KVKK / GDPR)',
      refund: 'Бас тарту, қайтару және өзгерту',
      commercial: 'Хабарлама келісімі',
      cookies: 'Cookie саясаты',
    },
    contactTitle: 'FlyToAspan by Infinitive Travel — Құқық және клиенттермен байланыс',
    contactSub: 'Алматы, Қазақстан және Ыстамбұл, Түркия · info@flytoaspan.com',
    contactNote: 'Ресми компания және Қазақстан тіркеу деректері Infinitive Travel арқылы жаңартылады.',
    docs: {
      terms: {
        heading: '1. Пайдалану шарттары және қашықтан қызмет көрсету шарты',
        paragraphs: [
          `Осы шарт бір тараптан FlyToAspan by Infinitive Travel (Қазақстан және халықаралық туризм стандарттарымен жұмыс істейтін платформа, тел.: ${PHONE_DISPLAY}, E-mail: info@flytoaspan.com) және екінші тараптан сайт арқылы әуе билеті, қонақүй немесе пакеттік тур сатып алатын Жолаушы / Тұтынушы арасында электронды түрде жасалады.`,
        ],
        subSections: [
          {
            title: '1.1. Қызмет сипаты және билет рәсімдеу',
            body: 'FlyToAspan — халықаралық және ішкі әуекомпаниялардың (Turkish Airlines, Air Astana, Pegasus, FlyArystan, SCAT, Lufthansa, Emirates және т.б.) тұрақты және чартерлік рейстерін, қонақүйлер мен турларды GDS және XML арқылы ұсынатын цифрлық платформа.',
          },
          {
            title: '1.2. Баға және 3D Secure төлем қауіпсіздігі',
            body: 'Экранда көрсетілген жалпы сомаға алымдар мен агенттік қызмет ақысы кіреді. Барлық төлемдер 256-Bit SSL және 3D Secure арқылы қорғалады; банк картасының нөмірі мен CVV кодтары серверде сақталмайды.',
          },
        ],
      },
      kvkk: {
        heading: '2. Дербес деректерді қорғау және құпиялылық саясаты (KVKK / GDPR)',
        paragraphs: [
          'FlyToAspan by Infinitive Travel («Деректер операторы») халықаралық KVKK және GDPR стандарттарына сәйкес дербес деректеріңіздің қауіпсіздігін қамтамасыз етеді.',
        ],
        bullets: [
          {
            label: 'Жеке басты куәландыратын және сапар құжаттары',
            text: 'Аты-жөні, туған күні, азаматтығы, жеке куәлік немесе төлқұжат нөмірі (тек PNR/E-Билет рәсімдеу және қонақүй/тур брондау үшін қолданылады).',
          },
          {
            label: 'Байланыс деректері',
            text: 'Электрондық пошта және телефон нөмірі (PNR коды, PDF билет және рейс хабарламаларын жіберу үшін).',
          },
          {
            label: 'Қауіпсіздік жазбалары',
            text: 'IP-мекенжай, сессия журналдары және заңды техникалық логтар.',
          },
        ],
        closing:
          'Құжат деректері заманауи шифрлаумен қорғалады. Деректерге қол жеткізу, түзету немесе жою сұрауларын info@flytoaspan.com мекенжайына жолдай аласыз.',
      },
      refund: {
        heading: '3. Билеттен бас тарту, қайтару және өзгерту шарттары',
        paragraphs: [
          'Әуе билетін қайтару және күнін өзгерту таңдалған тариф пакетіне (Eco Fly, Extra Fly, Prime Fly, Business Class) және әуекомпанияның ресми ережелеріне сәйкес орындалады:',
        ],
        bullets: [
          {
            label: 'Eco Fly (Эконом пакет)',
            text: 'Әуекомпания ережесі бойынша әдетте қайтарылмайды; айыппұл және тариф айырмасымен өзгертуге болады.',
          },
          {
            label: 'Extra Fly және Prime Fly',
            text: 'Икемді өзгерту және тариф карточкасында көрсетілген шарттармен ішінара немесе толық қайтару мүмкіндігін береді.',
          },
          {
            label: 'Business Class',
            text: 'Ұшу алдында тегін өзгерту және толық қайтару артықшылығын қамтиды.',
          },
          {
            label: 'Қонақүй және пакеттік турдан бас тарту',
            text: 'Жеткізушінің тегін бас тарту мерзімі ішінде толық қайтару жүргізіледі.',
          },
        ],
        closing: `Бас тарту немесе өзгерту сұрауын «Билеттер» (PNR тексеру) бетінен немесе тәулік бойы жұмыс істейтін ${PHONE_DISPLAY} желісі арқылы жібере аласыз.`,
      },
      commercial: {
        heading: '4. Коммерциялық электрондық хабарламаларға келісім',
        paragraphs: [
          'Тіркелу немесе брондау кезінде келісім берген жағдайда FlyToAspan жеңілдік купондарын (мыс. ASPAN350, SKYALA18), қонақүй акцияларын және баға хабарламаларын SMS, WhatsApp немесе E-mail арқылы жібере алады.',
          'Жарнамалық хабарламалардан кез келген уақытта Жеке кабинет арқылы бас тарта аласыз. PNR және рейс туралы хабарламалар ақпараттық сипатта болады.',
        ],
      },
      cookies: {
        heading: 'Cookie файлдары және браузер деректері',
        paragraphs: ['Төмендегі сайт жазбаларын қолданамыз. Аналитика міндетті емес. Таңдауыңызды төменгі мәзірдегі Cookie баптаулары арқылы өзгерте аласыз.'],
        bullets: [
          { label: 'Қауіпсіз сеанс · __Host-flytoaspan_session', text: 'Сайтқа кірген сеансты 7 күнге дейін сақтайтын бірінші тарап cookie файлы.' },
          { label: 'Сайт баптаулары · flytoaspan_lang_v1, flytoaspan_currency_v1, flytoaspan_recent_searches_v1', text: 'Тілді, валютаны және соңғы іздеулерді браузер деректері тазаланғанша сақтайды.' },
          { label: 'Ашылу экраны · flytoaspan_splash_seen', text: 'Қойынды сеансы кезінде ашылу экранының қайта көрсетілуін болдырмайтын жазба.' },
          { label: 'Келісім таңдауы · flytoaspan_cookie_preference_v2', text: 'Таңдауды өзгерткенше немесе браузер деректері тазаланғанша сақтайды.' },
          { label: 'Қосымша аналитика · flytoaspan_anon_sid', text: 'Рұқсат берілсе, қойынды сеансындағы сайтты пайдалану оқиғаларын байланыстырады. Рұқсат кері қайтарылғанда немесе сеанс аяқталғанда өшіріледі.' },
        ],
      },
    },
  },
};

export const LegalPages: React.FC<LegalPagesProps> = ({
  lang = 'TR',
  activeDoc,
  onSelectDoc,
  onBackHome,
}) => {
  const lu = LEGAL_UI[lang];
  const doc = lu.docs[activeDoc];
  const tabs: Array<{ key: LegalDocKey; title: string; icon: React.ReactNode }> = [
    { key: 'terms', title: lu.tabs.terms, icon: <FileText size={16} /> },
    { key: 'kvkk', title: lu.tabs.kvkk, icon: <Lock size={16} /> },
    { key: 'refund', title: lu.tabs.refund, icon: <RotateCcw size={16} /> },
    { key: 'commercial', title: lu.tabs.commercial, icon: <MailCheck size={16} /> },
    { key: 'cookies', title: lu.tabs.cookies, icon: <Cookie size={16} /> },
  ];

  return (
    <>
      <div className="inner-hero">
        <div className="container">
          <button type="button" className="inner-back-btn" onClick={onBackHome}>
            <ArrowLeft size={15} />
            {lu.back}
          </button>
          <div className="section-eyebrow on-dark">{lu.eyebrow}</div>
          <h1 className="inner-h1">{lu.title}</h1>
          <div className="route-pills" style={{ marginTop: 14 }}>
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`dest-toggle-btn ${activeDoc === t.key ? 'active' : ''}`}
                style={{
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: activeDoc === t.key ? undefined : 'rgba(255,255,255,0.08)',
                }}
                onClick={() => onSelectDoc(t.key)}
              >
                {t.icon}
                <span>{t.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="results-workspace">
        <div className="container" style={{ maxWidth: 920 }}>
          <div className="panel-card" style={{ lineHeight: 1.75, fontSize: 14.5 }}>
            <h2 style={{ marginTop: 0 }}>{doc.heading}</h2>
            {(activeDoc === 'terms' || activeDoc === 'refund') && <p role="note"><strong>{{
              TR: 'Ön yayın metni. Bu ortamda ücret tahsil edilmez ve gerçek bilet düzenlenmez.',
              EN: 'Preview terms. This environment does not collect payments or issue actual tickets.',
              RU: 'Предварительные условия. В этой версии оплата не взимается и билеты не оформляются.',
              KK: 'Алдын ала шарттар. Бұл ортада төлем алынбайды және нақты билет рәсімделмейді.',
            }[lang]}</strong></p>}
            {doc.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {doc.subSections?.map((sub) => (
              <React.Fragment key={sub.title}>
                <h4>{sub.title}</h4>
                <p>{sub.body}</p>
              </React.Fragment>
            ))}
            {doc.bullets && (
              <ul>
                {doc.bullets.map((b) => (
                  <li key={b.label}>
                    <strong>{b.label}:</strong> {b.text}
                  </li>
                ))}
              </ul>
            )}
            {doc.closing && <p>{doc.closing}</p>}

            <div
              style={{
                marginTop: 24,
                padding: '16px 20px',
                borderRadius: 14,
                background: 'var(--aspan-bg-soft)',
                border: '1px solid var(--aspan-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={22} color="#00A8B5" />
                <div>
                  <strong>{lu.contactTitle}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--aspan-text-muted)' }}>
                    {lu.contactSub}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--aspan-text-muted)', marginTop: 4 }}>
                    {lu.contactNote}
                  </div>
                </div>
              </div>
              <a href="tel:+77079917383" className="btn-gold-nav" style={{ height: 40 }}>
                <Phone size={15} />
                {PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
