import type { LangCode } from '../types';

export const CHARTER_COPY = {
  TR: {
    previewNotice: 'Bu bir charter (tarifesiz) uçuş veya özel bilettir. Biletleme süreci hava yolu tarafından gerçekleşmez ve uçuşa 12 saat kalana kadar güncellenebilir. İade ve değişiklik yapılamaz. Check-in için hava yolu ile iletişime geçmeniz gerekebilir.',
    title: 'Charter (tarifesiz) uçuş',
    summary: 'Bu seferde biletleme, bagaj, check-in, iptal ve değişiklik koşulları farklı olabilir.',
    rules: [
      'Biletin ne zaman düzenleneceği, check-in yöntemi ve bagaj hakkı seçilen seferin operatörüne ve paketine bağlıdır.',
      'Planlanan uçuş saati veya terminal değişebilir. Yolcu adını ve soyadını seyahat belgenizdeki yazımla karşılaştırın.',
      'Yolcu isteğine bağlı iptal, iade ve değişikliklerde seçilen biletin koşulları uygulanır. Uçuşun taşıyıcı tarafından iptal edilmesi veya değiştirilmesi halinde geçerli yolcu hakları saklıdır.',
    ],
    accept: 'Seçtiğim charter seferin koşullarını okudum ve kabul ediyorum. Yolcu bilgilerini seyahat belgesinden kontrol ettim.',
    required: 'Devam etmek için charter uçuş koşullarını onaylayın.',
  },
  EN: {
    title: 'Charter flight',
    summary: 'Ticket issuance, baggage, check-in, cancellations and changes may follow different rules on this flight.',
    rules: [
      'Ticket issuance timing, check-in and baggage allowances depend on the operator and the selected fare.',
      'The scheduled time or terminal may change. Check that each passenger’s name matches their travel document.',
      'The selected fare terms apply if you request a cancellation, refund or change. Applicable passenger rights remain in effect if the carrier cancels or changes the flight.',
    ],
    accept: 'I have read and accept the terms for the selected charter flight. I checked the passenger details against the travel documents.',
    required: 'Accept the charter flight terms to continue.',
  },
  RU: {
    title: 'Чартерный рейс',
    summary: 'На этом рейсе могут действовать особые условия оформления билета, провоза багажа, регистрации, отмены и изменения.',
    rules: [
      'Срок оформления билета, способ регистрации и нормы багажа зависят от оператора и выбранного тарифа.',
      'Плановое время вылета или терминал могут измениться. Сверьте имя и фамилию каждого пассажира с данными проездного документа.',
      'При отмене, возврате или изменении по инициативе пассажира действуют условия выбранного тарифа. Если перевозчик отменяет или изменяет рейс, применимые права пассажира сохраняются.',
    ],
    accept: 'Я прочитал(а) и принимаю условия выбранного чартерного рейса. Данные пассажиров сверены с проездными документами.',
    required: 'Чтобы продолжить, примите условия чартерного рейса.',
  },
  KK: {
    title: 'Чартерлік рейс',
    summary: 'Билет рәсімдеу, жүк, тіркелу, бас тарту және өзгерту шарттары осы рейсте өзгеше болуы мүмкін.',
    rules: [
      'Билет рәсімдеу уақыты, тіркелу тәсілі және жүк нормасы оператор мен таңдалған тарифке байланысты.',
      'Жоспарланған ұшу уақыты немесе терминал өзгеруі мүмкін. Әр жолаушының аты-жөнін жол жүру құжатымен салыстырыңыз.',
      'Жолаушының өтініші бойынша бас тарту, қайтару немесе өзгерту кезінде тариф шарттары қолданылады. Тасымалдаушы рейсті тоқтатса немесе өзгертсе, қолданыстағы жолаушы құқықтары сақталады.',
    ],
    accept: 'Таңдалған чартерлік рейстің шарттарын оқып, қабылдаймын. Жолаушы деректерін жол жүру құжаттарымен салыстырдым.',
    required: 'Жалғастыру үшін чартерлік рейс шарттарын қабылдаңыз.',
  },
} satisfies Record<LangCode, { title: string; summary: string; previewNotice?: string; rules: string[]; accept: string; required: string }>;
