/* =========================================================================
   KINO.KG core: i18n, API керектөөчү, роутер, жардамчылар, UI компоненттер.
   ========================================================================= */
'use strict';

/* ------------------------------ i18n ----------------------------------- */
const I18N = {
  ky: {
    home: 'Башкы бет', films: 'Фильмдер', cinemas: 'Кинотеатрлар', sessions: 'Сеанстар', about: 'Долбоор жөнүндө',
    city: 'Шаар', menu: 'Меню', help: 'Жардам', faq: 'Көп берилүүчү суроолор', refundRules: 'Билетти кайтаруу',
    newsletter: 'Жаңылыктар', newsletterText: 'Жаңы премьералар жана атайын сунуштар жөнүндө биринчи болуп билиңиз.',
    footerAbout: 'Кыргыз киносунун эң толук онлайн порталы: классика, жаңы тасмалар, сеанстар жана билеттер.',
    footerRights: 'Бардык укуктар корголгон', footerNote: 'Кыргыз киносу — дүйнөлүк кинематографиянын керемети',
    filmsMenu: 'Фильмдер каталогу', myTickets: 'Менин билеттерим', allCinemas: 'Бардык кинотеатрлар', nowPlaying: 'Кинотеатрларда', newReleases: 'Жаңы фильмдер', login: 'Кирүү', register: 'Каттоо',
    logout: 'Чыгуу', profile: 'Профиль', search: 'Издөө', searchPh: 'Фильм, режиссёр, актёр издеңиз…',
    watchNow: 'Билет алуу', details: 'Толугурак', allFilms: 'Бардык фильмдер', nowInCinema: 'Кинотеатрда',
    comingSoon: 'Жакында', popular: 'Популярдуу', newFilms: 'Жаңы фильмдер', tonight: 'Бүгүн кечинде',
    genres: 'Жанрлар', heroKicker: 'КЫРГЫЗ КЕРЕМЕТИ · 1941-ЖЫЛДАН БЕРИ',
    heroTitle: 'Кыргыз киносунун дүйнөсү', heroLead: '«Кыргыз керемети» классикасынан бүгүнкү премьераларга чейин — өз тилиңизде, өз экраныңызда.',
    heroBrowse: 'Каталогду ачуу', heroSessions: 'Бүгүнкү сеанстар',
    allCinemas: 'Бардык кинотеатрлар', nowPlaying: 'Кинотеатрларда', newReleases: 'Жаңы фильмдер',
    filmsCount: 'фильм', showtimesCount: 'сеанс', cinemasCount: 'кинотеатр', ticketsCount: 'билет сатылды',
    seatsLeft: 'бош орун', soldOut: 'Бардык орундар сатылды', buy: 'Алуу', from: 'баштап',
    min: 'мүн', rating: 'Баа', votes: 'пикир', director: 'Режиссёр', cast: 'Актёрлор', studio: 'Студия',
    country: 'Өлкө', language: 'Тил', age: 'Жаш чектөө', year: 'Жылы', runtime: 'Узундугу', genre: 'Жанр',
    synopsis: 'Сюжет', awards: 'Кызыктуу фактылар', reviews: 'Пикирлер', writeReview: 'Пикир жазуу',
    yourRating: 'Сиздин бааңыз', reviewPh: 'Фильм жөнүндө оюңузду жазыңыз…', send: 'Жөнөтүү',
    watchlist: 'Кийин көрүү', inWatchlist: 'Тизмеде', noReviews: 'Азырынча пикир жок. Биринчи болуп жазыңыз!',
    showtimes: 'Сеанстар', chooseDate: 'Күндү тандаңыз', cinema: 'Кинотеатр', hall: 'Зал', format: 'Формат',
    price: 'Баасы', subtitle: 'Тил', freeSeats: 'бош', chooseSeats: 'Орун тандоо', back: 'Артка',
    pickSeats: 'Орундарыңызды тандаңыз', screen: 'ЭКРАН', legendFree: 'Бош', legendSelected: 'Тандалды',
    legendTaken: 'Ээленген', legendPremium: 'Премиум', seatsSelected: 'Тандалган орундар', subtotal: 'Билеттер',
    serviceFee: 'Тейлөө акысы', discount: 'Арзандатуу', total: 'Жалпы', promo: 'Промокод',
    apply: 'Колдонуу', continuePay: 'Төлөмгө өтүү', contact: 'Байланыш маалыматтары', email: 'Электрондук почта',
    phone: 'Телефон', payment: 'Төлөм', payMethods: 'Төлөм ыкмасы', cardNumber: 'Карта номери',
    expiry: 'Мөөнөтү', cvc: 'CVC', payNow: 'Төлөө', processing: 'Иштеп жатат…',
    orderCreated: 'Заказ түзүлдү', orderPaid: 'Төлөм ийгиликтүү!', yourTickets: 'Сиздин билеттериңиз',
    orderCode: 'Заказ', seat: 'Орун', row: 'Катар', downloadTicket: 'Билетти жүктөө', print: 'Басып чыгаруу',
    backHome: 'Башкы бетке', soldOutErr: 'Тандалган орун ээленди. Башка орун тандаңыз.',
    myOrders: 'Заказдар', myTicketsTab: 'Билеттер', myWatchlist: 'Кийин көрүү', settings: 'Жөндөөлөр',
    noOrders: 'Азырынча заказ жок', noTickets: 'Азырынча билет жок', noWatchlist: 'Тизме бош',
    cancel: 'Жокко чыгаруу', close: 'Жабуу', save: 'Сактоо', saved: 'Сакталды', error: 'Ката',
    loginTitle: 'Кирүү', registerTitle: 'Каттоо', password: 'Пароль', name: 'Атыңыз', noAccount: 'Аккаунтуңуз жокпу?',
    haveAccount: 'Аккаунтуңуз барбы?', forgot: 'Паролду унуттуңузбу?', demoTip: 'Демо: admin@kinokg.kg / admin1234',
    checkout: 'Заказды тастыктоо', orderSummary: 'Заказ', holdNote: 'Орундар 12 мүнөткө кармалат',
    empty: 'Эч нерсе табылган жок', loading: 'Жүктөлүүдө…', reset: 'Тазалоо', filters: 'Фильтрлер',
    sortPopular: 'Популярдуу боюнча', sortNew: 'Жаңы боюнча', sortRating: 'Баа боюнча', sortTitle: 'Алфавит боюнча',
    allGenres: 'Бардык жанрлар', allYears: 'Бардык жылдар', admin: 'Админ панели', verified: 'Текшерилди',
    paymentDemo: 'Демо-төлөм (чыныгы акча алынбайт)', more: 'Кененирээк', date: 'Күнү', time: 'Убактысы',
    ticketNote: 'Бул билетти кинотеатрда QR-код менен көрсөтүңүз. Ар бир билет жеке кодго ээ.',
    chooseCinema: 'Кинотеатрды тандаңыз', address: 'Дареги', hallFormat: 'Зал / формат', filmsToday: 'Бүгүн',
    emptyShowtimes: 'Бул күнү сеанс жок. Башка күндү тандаңыз.',
    confirmEmail: 'Заказдын кодун жана билеттериңизди сактап коюңуз. Ошондой эле электрондук почтаңызга жөнөтүлөт.',
    statusPending: 'Күтүүдө', statusPaid: 'Төлөндү', statusCancelled: 'Жокко чыгарылды', statusRefunded: 'Кайтарылды',
    viewAll: 'Баарын көрүү', backTo: 'Артка', trending: 'Трендде', ratingShort: 'баа',
    faqTitle: 'Көп берилүүчү суроолор', refundTitle: 'Билетти кайтаруу эрежелери', aboutTitle: 'Долбоор жөнүндө',
    aboutLead: 'KINO.KG — кыргыз киносунун мурасын сактоо жана заманбап кыргыз тасмаларын кеңири жайылтуу үчүн түзүлгөн портал.',
    seats: 'орун', seatCount: 'орун', confirmOrder: 'Төлөмдү тастыктоо', orderExpired: 'Заказдын убактысы бүттү',
    adminTitle: 'Админ панели', revenue: 'Түшүм', users: 'Колдонуучулар', newFilm: 'Жаңы фильм кошуу',
    newShowtime: 'Жаңы сеанс', verifyTicket: 'Билетти текшерүү', refund: 'Кайтаруу', ticketChecked: 'Билет колдонулган',
    loginRequired: 'Улантуу үчүн кириңиз', promoApplied: 'Промокод колдонулду', invalidPromo: 'Промокод жараксыз',
    copied: 'Көчүрүлдү', backToFilms: 'Фильмдерге кайтуу', noData: 'Маалымат жок',
    welcome: 'Кош келиңиз', logoutNote: 'Сессия жабылды',
    aboutBody: 'Долбоор кыргыз тилиндеги кино маалыматын бир жерге топтойт: «Кыргыз керемети» мезгилинин классикасы, көз карандысыз режиссёрлордун тасмалары, кинотеатрлардын афишасы жана онлайн билет сатуу. Бардык маалымат кыргыз, орус жана англис тилдеринде берилет.',
    techTitle: 'Кантип иштейт', filmCountAll: 'Каталогдо',
  },
  ru: {
    home: 'Главная', films: 'Фильмы', cinemas: 'Кинотеатры', sessions: 'Сеансы', about: 'О проекте',
    city: 'Город', menu: 'Меню', help: 'Помощь', faq: 'Частые вопросы', refundRules: 'Возврат билетов',
    newsletter: 'Новости', newsletterText: 'Узнавайте первыми о премьерах и специальных предложениях.',
    footerAbout: 'Самый полный онлайн-портал кыргызского кино: классика, новинки, сеансы и билеты.',
    footerRights: 'Все права защищены', footerNote: 'Кыргызское кино — чудо мирового кинематографа',
    filmsMenu: 'Каталог фильмов', myTickets: 'Мои билеты', allCinemas: 'Все кинотеатры', nowPlaying: 'В кинотеатрах', newReleases: 'Новинки', login: 'Войти', register: 'Регистрация',
    logout: 'Выйти', profile: 'Профиль', search: 'Поиск', searchPh: 'Найдите фильм, режиссёра, актёра…',
    watchNow: 'Купить билет', details: 'Подробнее', allFilms: 'Все фильмы', nowInCinema: 'В кинотеатрах',
    comingSoon: 'Скоро', popular: 'Популярное', newFilms: 'Новинки', tonight: 'Сегодня вечером',
    genres: 'Жанры', heroKicker: 'КЫРГЫЗСКОЕ ЧУДО · С 1941 ГОДА',
    heroTitle: 'Мир кыргызского кино', heroLead: 'От классики «кыргызского чуда» до сегодняшних премьер — на вашем языке и вашем экране.',
    heroBrowse: 'Открыть каталог', heroSessions: 'Сеансы сегодня',
    filmsCount: 'фильмов', showtimesCount: 'сеансов', cinemasCount: 'кинотеатра', ticketsCount: 'билетов продано',
    seatsLeft: 'свободно', soldOut: 'Все места проданы', buy: 'Купить', from: 'от',
    min: 'мин', rating: 'Рейтинг', votes: 'отзывов', director: 'Режиссёр', cast: 'Актёры', studio: 'Студия',
    country: 'Страна', language: 'Язык', age: 'Возраст', year: 'Год', runtime: 'Длительность', genre: 'Жанр',
    synopsis: 'Сюжет', awards: 'Факты', reviews: 'Отзывы', writeReview: 'Написать отзыв',
    yourRating: 'Ваша оценка', reviewPh: 'Поделитесь мнением о фильме…', send: 'Отправить',
    watchlist: 'Смотреть позже', inWatchlist: 'В списке', noReviews: 'Пока нет отзывов. Будьте первым!',
    showtimes: 'Сеансы', chooseDate: 'Выберите дату', cinema: 'Кинотеатр', hall: 'Зал', format: 'Формат',
    price: 'Цена', subtitle: 'Язык', freeSeats: 'свободно', chooseSeats: 'Выбрать места', back: 'Назад',
    pickSeats: 'Выберите места', screen: 'ЭКРАН', legendFree: 'Свободно', legendSelected: 'Выбрано',
    legendTaken: 'Занято', legendPremium: 'Премиум', seatsSelected: 'Выбранные места', subtotal: 'Билеты',
    serviceFee: 'Сервисный сбор', discount: 'Скидка', total: 'Итого', promo: 'Промокод',
    apply: 'Применить', continuePay: 'Перейти к оплате', contact: 'Контактные данные', email: 'Эл. почта',
    phone: 'Телефон', payment: 'Оплата', payMethods: 'Способ оплаты', cardNumber: 'Номер карты',
    expiry: 'Срок', cvc: 'CVC', payNow: 'Оплатить', processing: 'Обработка…',
    orderCreated: 'Заказ создан', orderPaid: 'Оплата прошла успешно!', yourTickets: 'Ваши билеты',
    orderCode: 'Заказ', seat: 'Место', row: 'Ряд', downloadTicket: 'Скачать билет', print: 'Печать',
    backHome: 'На главную', soldOutErr: 'Выбранное место уже занято. Выберите другое.',
    myOrders: 'Заказы', myTicketsTab: 'Билеты', myWatchlist: 'Смотреть позже', settings: 'Настройки',
    noOrders: 'Заказов пока нет', noTickets: 'Билетов пока нет', noWatchlist: 'Список пуст',
    cancel: 'Отмена', close: 'Закрыть', save: 'Сохранить', saved: 'Сохранено', error: 'Ошибка',
    loginTitle: 'Вход', registerTitle: 'Регистрация', password: 'Пароль', name: 'Имя', noAccount: 'Нет аккаунта?',
    haveAccount: 'Есть аккаунт?', forgot: 'Забыли пароль?', demoTip: 'Демо: admin@kinokg.kg / admin1234',
    checkout: 'Оформление заказа', orderSummary: 'Заказ', holdNote: 'Места держатся 12 минут',
    empty: 'Ничего не найдено', loading: 'Загрузка…', reset: 'Сбросить', filters: 'Фильтры',
    sortPopular: 'По популярности', sortNew: 'По новизне', sortRating: 'По рейтингу', sortTitle: 'По алфавиту',
    allGenres: 'Все жанры', allYears: 'Все годы', admin: 'Админ-панель', verified: 'Проверен',
    paymentDemo: 'Демо-оплата (реальные деньги не списываются)', more: 'Ещё', date: 'Дата', time: 'Время',
    ticketNote: 'Покажите этот билет в кинотеатре: QR-код и код проверяются сканером. Каждый билет имеет свой код.',
    chooseCinema: 'Выберите кинотеатр', address: 'Адрес', hallFormat: 'Зал / формат', filmsToday: 'Сегодня',
    emptyShowtimes: 'На этот день сеансов нет. Выберите другую дату.',
    confirmEmail: 'Сохраните код заказа и билеты — они также будут отправлены на вашу почту.',
    statusPending: 'Ожидает', statusPaid: 'Оплачен', statusCancelled: 'Отменён', statusRefunded: 'Возвращён',
    viewAll: 'Смотреть все', backTo: 'Назад', trending: 'В тренде', ratingShort: 'рейтинг',
    faqTitle: 'Частые вопросы', refundTitle: 'Правила возврата билетов', aboutTitle: 'О проекте',
    aboutLead: 'KINO.KG — портал для сохранения наследия кыргызского кино и продвижения современных кыргызских фильмов.',
    seats: 'мест', seatCount: 'мест', confirmOrder: 'Подтвердить оплату', orderExpired: 'Срок заказа истёк',
    adminTitle: 'Админ-панель', revenue: 'Выручка', users: 'Пользователи', newFilm: 'Добавить фильм',
    newShowtime: 'Новый сеанс', verifyTicket: 'Проверить билет', refund: 'Возврат', ticketChecked: 'Билет уже использован',
    loginRequired: 'Войдите, чтобы продолжить', promoApplied: 'Промокод применён', invalidPromo: 'Промокод недействителен',
    copied: 'Скопировано', backToFilms: 'К фильмам', noData: 'Нет данных',
    welcome: 'Добро пожаловать', logoutNote: 'Вы вышли',
    aboutBody: 'Проект собирает информацию о кыргызском кино в одном месте: классика «кыргызского чуда», фильмы независимых режиссёров, афиши кинотеатров и онлайн-продажа билетов. Все данные доступны на кыргызском, русском и английском.',
    techTitle: 'Как это работает', filmCountAll: 'В каталоге',
  },
  en: {
    home: 'Home', films: 'Films', cinemas: 'Cinemas', sessions: 'Showtimes', about: 'About',
    city: 'City', menu: 'Menu', help: 'Help', faq: 'FAQ', refundRules: 'Ticket refunds',
    newsletter: 'Newsletter', newsletterText: 'Be the first to know about premieres and special offers.',
    footerAbout: 'The most complete online portal for Kyrgyz cinema: classics, new releases, showtimes and tickets.',
    footerRights: 'All rights reserved', footerNote: 'Kyrgyz cinema — a wonder of world film',
    filmsMenu: 'Film catalogue', myTickets: 'My tickets', allCinemas: 'All cinemas', nowPlaying: 'Now playing', newReleases: 'New releases', login: 'Sign in', register: 'Sign up',
    logout: 'Sign out', profile: 'Profile', search: 'Search', searchPh: 'Find a film, director or actor…',
    watchNow: 'Buy tickets', details: 'Details', allFilms: 'All films', nowInCinema: 'In cinemas',
    comingSoon: 'Coming soon', popular: 'Popular', newFilms: 'New releases', tonight: 'Tonight',
    genres: 'Genres', heroKicker: 'THE KYRGYZ WONDER · SINCE 1941',
    heroTitle: 'The world of Kyrgyz cinema', heroLead: 'From the classics of the “Kyrgyz wonder” to today’s premieres — in your language, on your screen.',
    heroBrowse: 'Browse catalogue', heroSessions: 'Showtimes today',
    filmsCount: 'films', showtimesCount: 'showtimes', cinemasCount: 'cinemas', ticketsCount: 'tickets sold',
    seatsLeft: 'seats left', soldOut: 'Sold out', buy: 'Buy', from: 'from',
    min: 'min', rating: 'Rating', votes: 'reviews', director: 'Director', cast: 'Cast', studio: 'Studio',
    country: 'Country', language: 'Language', age: 'Age', year: 'Year', runtime: 'Runtime', genre: 'Genre',
    synopsis: 'Synopsis', awards: 'Trivia', reviews: 'Reviews', writeReview: 'Write a review',
    yourRating: 'Your rating', reviewPh: 'Share your thoughts about the film…', send: 'Send',
    watchlist: 'Watchlist', inWatchlist: 'In watchlist', noReviews: 'No reviews yet. Be the first!',
    showtimes: 'Showtimes', chooseDate: 'Choose a date', cinema: 'Cinema', hall: 'Hall', format: 'Format',
    price: 'Price', subtitle: 'Language', freeSeats: 'free', chooseSeats: 'Choose seats', back: 'Back',
    pickSeats: 'Pick your seats', screen: 'SCREEN', legendFree: 'Free', legendSelected: 'Selected',
    legendTaken: 'Taken', legendPremium: 'Premium', seatsSelected: 'Selected seats', subtotal: 'Tickets',
    serviceFee: 'Service fee', discount: 'Discount', total: 'Total', promo: 'Promo code',
    apply: 'Apply', continuePay: 'Continue to payment', contact: 'Contact details', email: 'Email',
    phone: 'Phone', payment: 'Payment', payMethods: 'Payment method', cardNumber: 'Card number',
    expiry: 'Expiry', cvc: 'CVC', payNow: 'Pay now', processing: 'Processing…',
    orderCreated: 'Order created', orderPaid: 'Payment successful!', yourTickets: 'Your tickets',
    orderCode: 'Order', seat: 'Seat', row: 'Row', downloadTicket: 'Download ticket', print: 'Print',
    backHome: 'Back home', soldOutErr: 'That seat was just taken. Please pick another.',
    myOrders: 'Orders', myTicketsTab: 'Tickets', myWatchlist: 'Watchlist', settings: 'Settings',
    noOrders: 'No orders yet', noTickets: 'No tickets yet', noWatchlist: 'Your watchlist is empty',
    cancel: 'Cancel', close: 'Close', save: 'Save', saved: 'Saved', error: 'Error',
    loginTitle: 'Sign in', registerTitle: 'Sign up', password: 'Password', name: 'Name', noAccount: 'No account?',
    haveAccount: 'Have an account?', forgot: 'Forgot password?', demoTip: 'Demo: admin@kinokg.kg / admin1234',
    checkout: 'Checkout', orderSummary: 'Order', holdNote: 'Seats are held for 12 minutes',
    empty: 'Nothing found', loading: 'Loading…', reset: 'Reset', filters: 'Filters',
    sortPopular: 'Most popular', sortNew: 'Newest', sortRating: 'Top rated', sortTitle: 'A–Z',
    allGenres: 'All genres', allYears: 'All years', admin: 'Admin panel', verified: 'Verified',
    paymentDemo: 'Demo payment (no real money is charged)', more: 'More', date: 'Date', time: 'Time',
    ticketNote: 'Show this ticket at the cinema. Each ticket has its own QR code and code.',
    chooseCinema: 'Choose a cinema', address: 'Address', hallFormat: 'Hall / format', filmsToday: 'Today',
    emptyShowtimes: 'No showtimes on this date. Try another day.',
    confirmEmail: 'Save your order code and tickets — a copy is also sent to your email.',
    statusPending: 'Pending', statusPaid: 'Paid', statusCancelled: 'Cancelled', statusRefunded: 'Refunded',
    viewAll: 'View all', backTo: 'Back', trending: 'Trending', ratingShort: 'rating',
    faqTitle: 'FAQ', refundTitle: 'Ticket refund policy', aboutTitle: 'About the project',
    aboutLead: 'KINO.KG is a portal built to preserve the heritage of Kyrgyz cinema and promote contemporary Kyrgyz films.',
    seats: 'seats', seatCount: 'seats', confirmOrder: 'Confirm payment', orderExpired: 'Order expired',
    adminTitle: 'Admin panel', revenue: 'Revenue', users: 'Users', newFilm: 'Add film',
    newShowtime: 'New showtime', verifyTicket: 'Verify ticket', refund: 'Refund', ticketChecked: 'Ticket already used',
    loginRequired: 'Sign in to continue', promoApplied: 'Promo applied', invalidPromo: 'Invalid promo code',
    copied: 'Copied', backToFilms: 'Back to films', noData: 'No data',
    welcome: 'Welcome', logoutNote: 'Signed out',
    aboutBody: 'The project gathers information about Kyrgyz cinema in one place: classics of the “Kyrgyz wonder”, films by independent directors, cinema listings and online ticketing. All data is available in Kyrgyz, Russian and English.',
    techTitle: 'How it works', filmCountAll: 'In catalogue',
  }
};

const DateLoc = {
  ky: { months: ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],
        days: ['Жек','Дүй','Шей','Шар','Бейш','Жума','Ишм'], today: 'Бүгүн', tomorrow: 'Эртең' },
  ru: { months: ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],
        days: ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'], today: 'Сегодня', tomorrow: 'Завтра' },
  en: { months: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
        days: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], today: 'Today', tomorrow: 'Tomorrow' }
};

let LANG = localStorage.getItem('kinokg-lang') || 'ky';
const t = (key) => (I18N[LANG] && I18N[LANG][key]) || I18N.ky[key] || key;
const L = (obj, base) => obj ? (obj[LANG] || obj[base] || obj.ky || obj.ru || obj.en || '') : '';

/* ------------------------------ Утилиталар ----------------------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' сом';
const num = (n) => new Intl.NumberFormat('ru-RU').format(n);
const pad = (n) => String(n).padStart(2, '0');
const nl2br = (s) => esc(s || '').replace(/\n/g, '<br>');
const debounce = (fn, ms = 250) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };
const qs = (name) => new URLSearchParams(location.search).get(name);

function fmtDate(iso, opts = {}) {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T'));
  if (isNaN(d)) return iso;
  const loc = DateLoc[LANG];
  if (opts.time) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (opts.full) return `${loc.days[d.getDay()]}, ${d.getDate()} ${loc.months[d.getMonth()]} ${d.getFullYear()}`;
  return `${d.getDate()} ${loc.months[d.getMonth()]}`;
}
function fmtDayLabel(iso) {
  const d = new Date(iso + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86400000);
  const loc = DateLoc[LANG];
  if (diff === 0) return loc.today;
  if (diff === 1) return loc.tomorrow;
  return loc.days[d.getDay()];
}
function timeAgo(iso) {
  const d = new Date(iso.replace(' ', 'T'));
  const mins = Math.round((Date.now() - d) / 60000);
  if (mins < 1) return 'азыр';
  if (mins < 60) return `${mins} мүн мурун`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} саат мурун`;
  return fmtDate(iso);
}

/* ------------------------------- API ----------------------------------- */
const API = {
  async req(path, opts = {}) {
    const res = await fetch('/api' + path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { data = {}; }
    if (!res.ok) {
      const e = new Error(data.error || `HTTP ${res.status}`);
      e.status = res.status; e.data = data;
      throw e;
    }
    return data;
  },
  get(p) { return this.req(p); },
  post(p, body) { return this.req(p, { method: 'POST', body: JSON.stringify(body || {}) }); },
  del(p) { return this.req(p, { method: 'DELETE' }); },
};

/* ------------------------------ Абал (state) --------------------------- */
const State = {
  user: null,
  home: null,
  genres: [],
  cities: [],
  lastResults: null,
};

/* ------------------------------- Toast --------------------------------- */
function toast(msg, kind = '') {
  const box = document.createElement('div');
  box.className = 'toast ' + kind;
  box.textContent = msg;
  $('#toasts').appendChild(box);
  setTimeout(() => { box.style.opacity = '0'; box.style.transform = 'translateY(8px)'; box.style.transition = '.25s'; }, 3200);
  setTimeout(() => box.remove(), 3600);
}

/* ------------------------------- Модалдар ------------------------------ */
const Modal = {
  open(html, { width = 720, onMount } = {}) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal open"><div class="box" style="--w:${width}px">${html}</div></div>`;
    const modal = $('.modal', root);
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) Modal.close(); });
    $$('.x, [data-close]', modal).forEach(b => b.addEventListener('click', () => Modal.close()));
    document.body.style.overflow = 'hidden';
    if (onMount) onMount(modal);
    return modal;
  },
  close() {
    $('#modal-root').innerHTML = '';
    document.body.style.overflow = '';
  },
};

/* ------------------------------ Роутер --------------------------------- */
const Router = {
  routes: {},
  add(path, fn) { this.routes[path] = fn; return this; },
  parse() {
    let hash = location.hash.replace(/^#/, '') || '/';
    const [path, query] = hash.split('?');
    return { path: path || '/', params: new URLSearchParams(query || '') };
  },
  async render() {
    const { path, params } = this.parse();
    const parts = path.split('/').filter(Boolean);
    const seg1 = '/' + (parts[0] || '');
    const seg2 = '/' + (parts[0] || '') + '/' + (parts[1] || '');
    let fn = null, args = [];
    if (this.routes[seg2]) { fn = this.routes[seg2]; args = [decodeURIComponent(parts[1] || ''), params]; }
    else if (this.routes[path]) { fn = this.routes[path]; args = [undefined, params]; }
    else if (this.routes[seg1]) { fn = this.routes[seg1]; args = [parts.slice(1).map(decodeURIComponent), params]; }
    else if (this.routes['/']) { fn = this.routes['/']; }
    if (!fn) return;
    // навигацияны белгилөө
    const top = '/' + (parts[0] || '');
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === (parts[0] || 'home')));
    window.scrollTo({ top: 0 });
    const app = $('#app');
    app.setAttribute('aria-busy', 'true');
    try {
      await fn(app, ...args);
    } catch (e) {
      console.error(e);
      app.innerHTML = `<div class="wrap" style="padding:70px 0"><div class="panel center">
        <h2>${t('error')}</h2><p class="muted">${esc(e.message)}</p>
        <a class="btn btn-primary" href="#/">${t('backHome')}</a></div></div>`;
    } finally {
      app.removeAttribute('aria-busy');
    }
  },
};
window.addEventListener('hashchange', () => Router.render());

/* ------------------------------ Компоненттер --------------------------- */
function posterCard(f, opts = {}) {
  const rating = f.rating ? `<span class="rate-pill">★ ${(+f.rating).toFixed(1)}</span>` : '';
  const now = f.shows_in_cinema && f.status === 'released' ? `<span class="badge-now">${t('nowInCinema')}</span>`
    : (f.status === 'coming_soon' ? `<span class="badge-now" style="background:#38414f">${t('comingSoon')}</span>` : '');
  return `<article class="poster-card" data-slug="${esc(f.slug)}" tabindex="0" role="link" aria-label="${esc(f.title_ky)}">
    <div class="frame">
      <span class="badge-year">${f.year}</span>${now}
      <img src="${esc(f.poster)}" alt="${esc(f.title_ky)}${LANG === 'ru' ? ' — ' + esc(f.title_ru) : ''}" loading="lazy">
      ${rating}
    </div>
    <div>
      <h3>${esc(f['title_' + LANG] || f.title_ky)}</h3>
      <div class="sub"><span>${esc(L(f.genre))}</span><span class="dot"></span><span>${f.runtime} ${t('min')}</span>
      ${f.next_show ? `<span class="dot"></span><span style="color:var(--gold-2)">${fmtDate(f.next_show, { time: true })}</span>` : ''}</div>
    </div>
  </article>`;
}
function bindCards(root = document) {
  $$('.poster-card', root).forEach(card => {
    const go = () => { location.hash = '#/film/' + card.dataset.slug; };
    card.addEventListener('click', go);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  });
}
function skeletonCards(n = 10) {
  return Array.from({ length: n }, () => `<div class="skel skel-poster"></div>`).join('');
}
function emptyState(text, icon = '🎬') {
  return `<div class="panel center" style="padding:46px 20px"><div style="font-size:38px">${icon}</div>
    <p class="muted" style="margin:10px 0 0">${esc(text)}</p></div>`;
}
function statusBadge(status) {
  const map = { pending: 'statusPending', paid: 'statusPaid', cancelled: 'statusCancelled', refunded: 'statusRefunded' };
  return `<span class="status ${status}">${t(map[status] || status)}</span>`;
}
function sectionHead(kicker, title, sub, right = '') {
  return `<div class="section-head"><div><div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2>
    ${sub ? `<p>${esc(sub)}</p>` : ''}</div>${right}</div>`;
}

/* ------------------------------- QR-код -------------------------------- */
function qrSvg(text, size = 140) {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
  } catch (e) {
    return `<div style="color:#000;font-size:10px;padding:8px">QR жеткиликсиз</div>`;
  }
}

/* ---------------------------- Аутентификация --------------------------- */
const Auth = {
  async refresh() {
    try {
      const d = await API.get('/auth/me');
      State.user = d.user;
    } catch (e) { State.user = null; }
    renderAuthSlot();
    return State.user;
  },
  async login(email, password) {
    const d = await API.post('/auth/login', { email, password });
    State.user = d.user; renderAuthSlot();
    return d.user;
  },
  async register(name, email, password) {
    const d = await API.post('/auth/register', { name, email, password });
    State.user = d.user; renderAuthSlot();
    return d.user;
  },
  async logout() {
    await API.post('/auth/logout');
    State.user = null; renderAuthSlot();
    toast(t('logoutNote'));
    if (location.hash.startsWith('#/account') || location.hash.startsWith('#/admin')) location.hash = '#/';
    else Router.render();
  },
};

function renderAuthSlot() {
  const slot = $('#auth-slot');
  if (!slot) return;
  if (State.user) {
    const initial = (State.user.name || '?').trim()[0].toUpperCase();
    slot.innerHTML = `
      <a class="btn btn-ghost btn-sm hide-sm" href="#/account/tickets" title="${t('myTickets')}">
        🎟 <span class="hide-sm">${t('myTickets')}</span></a>
      ${State.user.role === 'admin' ? `<a class="btn btn-outline btn-sm" href="#/admin">${t('admin')}</a>` : ''}
      <button class="avatar" id="avatar-btn" title="${esc(State.user.name)}">${initial}</button>
      <div id="user-menu" class="modal" style="display:none"></div>`;
    $('#avatar-btn').onclick = (e) => {
      e.stopPropagation();
      openUserMenu(e.currentTarget);
    };
  } else {
    slot.innerHTML = `
      <button class="btn btn-ghost btn-sm" id="login-btn">${t('login')}</button>
      <button class="btn btn-primary btn-sm" id="register-btn">${t('register')}</button>`;
    $('#login-btn').onclick = () => openAuth('login');
    $('#register-btn').onclick = () => openAuth('register');
  }
}

function openUserMenu(anchor) {
  const r = anchor.getBoundingClientRect();
  const menu = document.createElement('div');
  menu.style.cssText = `position:fixed;top:${r.bottom + 8}px;right:${window.innerWidth - r.right}px;z-index:130;
    background:var(--panel);border:1px solid #2c3340;border-radius:14px;padding:8px;min-width:220px;box-shadow:var(--shadow)`;
  menu.innerHTML = `
    <div style="padding:10px 12px;border-bottom:1px solid var(--line-soft);margin-bottom:6px">
      <b style="font-size:14px">${esc(State.user.name)}</b>
      <div class="muted small">${esc(State.user.email)}</div></div>
    ${State.user.role === 'admin' ? `<a class="btn btn-ghost btn-sm btn-block" style="justify-content:flex-start" href="#/admin">⚙ ${t('admin')}</a>` : ''}
    <a class="btn btn-ghost btn-sm btn-block" style="justify-content:flex-start" href="#/account/tickets">🎟 ${t('myTickets')}</a>
    <a class="btn btn-ghost btn-sm btn-block" style="justify-content:flex-start" href="#/account/orders">🧾 ${t('myOrders')}</a>
    <a class="btn btn-ghost btn-sm btn-block" style="justify-content:flex-start" href="#/account/watchlist">🔖 ${t('myWatchlist')}</a>
    <a class="btn btn-ghost btn-sm btn-block" style="justify-content:flex-start" href="#/account/settings">👤 ${t('profile')}</a>
    <button class="btn btn-ghost btn-sm btn-block" style="justify-content:flex-start;color:#ff8f7d" id="menu-logout">↩ ${t('logout')}</button>`;
  document.body.appendChild(menu);
  const close = () => menu.remove();
  setTimeout(() => document.addEventListener('click', close, { once: true }), 0);
  $('#menu-logout', menu).onclick = () => { close(); Auth.logout(); };
  $$('a', menu).forEach(a => a.addEventListener('click', close));
}

function openAuth(mode = 'login', after) {
  const isLogin = mode === 'login';
  Modal.open(`
    <div class="head"><div><h2>${isLogin ? t('loginTitle') : t('registerTitle')}</h2>
      <p class="muted small" style="margin:6px 0 0">${isLogin ? t('demoTip') : t('aboutLead')}</p></div>
      <button class="x" data-close>✕</button></div>
    <form id="auth-form" class="form-grid">
      ${isLogin ? '' : `<label class="field wide"><span>${t('name')}</span><input name="name" autocomplete="name" required minlength="2" placeholder="Айбек Асанов"></label>`}
      <label class="field wide"><span>${t('email')}</span><input name="email" type="email" autocomplete="email" required placeholder="siz@mail.kg"></label>
      <label class="field wide"><span>${t('password')}</span><input name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required minlength="6" placeholder="••••••••"></label>
      <p class="error-text wide" id="auth-err"></p>
      <button class="btn btn-primary wide" type="submit" id="auth-submit">${isLogin ? t('login') : t('register')}</button>
    </form>
    <div class="spread" style="margin-top:16px">
      <button class="btn btn-ghost btn-sm" id="switch-mode">${isLogin ? t('noAccount') + ' ' + t('register') : t('haveAccount') + ' ' + t('login')}</button>
      ${isLogin ? `<button class="btn btn-ghost btn-sm" id="forgot-btn">${t('forgot')}</button>` : ''}
    </div>
    ${isLogin ? `<div class="chips" style="margin-top:14px">
      <button class="chip" type="button" data-demo="demo@kinokg.kg|demo1234">Демо колдонуучу</button>
      <button class="chip" type="button" data-demo="admin@kinokg.kg|admin1234">Админ</button></div>` : ''}
  `, { width: 460, onMount(box) {
    $$('[data-demo]', box).forEach(b => b.onclick = () => {
      const [e, p] = b.dataset.demo.split('|');
      $('[name=email]', box).value = e; $('[name=password]', box).value = p;
    });
    $('#switch-mode', box).onclick = () => openAuth(isLogin ? 'register' : 'login', after);
    const forgot = $('#forgot-btn', box);
    if (forgot) forgot.onclick = () => openForgot();
    $('#auth-form', box).onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = $('#auth-submit', box), errEl = $('#auth-err', box);
      btn.disabled = true; btn.textContent = t('processing'); errEl.textContent = '';
      try {
        if (isLogin) await Auth.login(fd.get('email').trim(), fd.get('password'));
        else await Auth.register(fd.get('name').trim(), fd.get('email').trim(), fd.get('password'));
        Modal.close();
        toast(t('welcome') + ', ' + State.user.name.split(' ')[0] + '!', 'ok');
        if (after) after(); else Router.render();
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false; btn.textContent = isLogin ? t('login') : t('register');
      }
    };
  } });
}

function openForgot() {
  Modal.open(`<div class="head"><h2>${t('forgot')}</h2><button class="x" data-close>✕</button></div>
    <form id="forgot-form" class="stack">
      <label class="field"><span>${t('email')}</span><input name="email" type="email" required placeholder="siz@mail.kg"></label>
      <button class="btn btn-primary" type="submit">→</button>
      <div id="forgot-out" class="small muted"></div>
    </form>`, { width: 420, onMount(box) {
    $('#forgot-form', box).onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', box); btn.disabled = true;
      try {
        const d = await API.post('/auth/forgot-password', { email: $('[name=email]', box).value.trim() });
        $('#forgot-out', box).innerHTML = `${esc(d.message)}
          ${d.reset_link ? `<div class="panel" style="margin-top:12px;padding:12px">
            <div class="small muted">Демо режим: шилтеме</div>
            <a class="btn btn-outline btn-sm" style="margin-top:8px" href="${esc(d.reset_link)}">${t('reset')} →</a></div>` : ''}`;
      } catch (err) { $('#forgot-out', box).textContent = err.message; }
      btn.disabled = false;
    };
  } });
}

/* --------------------------- Тил которуу ------------------------------ */
function renderLangSwitch() {
  $('#lang-switch').innerHTML = ['ky', 'ru', 'en'].map(l =>
    `<button class="chip ${LANG === l ? 'active' : ''}" style="padding:6px 9px;font-size:11.5px" data-lang="${l}">${l.toUpperCase()}</button>`).join('');
  $$('#lang-switch [data-lang]').forEach(b => b.onclick = () => {
    LANG = b.dataset.lang;
    localStorage.setItem('kinokg-lang', LANG);
    document.documentElement.lang = LANG;
    renderLangSwitch();
    translateStatic();
    Router.render();
  });
}

function translateStatic() {
  document.documentElement.lang = LANG;
  $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  if ($('#search-input')) $('#search-input').placeholder = t('searchPh');
}

/* ------------------------------ Поиск ---------------------------------- */
const SearchOverlay = {
  open() {
    $('#search-overlay').classList.add('open');
    $('#search-input').value = '';
    $('#search-results').innerHTML = `<p class="muted small">${t('popular')}: «Ак кеме», «Курманжан датка», «Бешкемпир»…</p>`;
    setTimeout(() => $('#search-input').focus(), 30);
  },
  close() { $('#search-overlay').classList.remove('open'); },
  bind() {
    $('#search-open').onclick = () => this.open();
    $('#search-close').onclick = () => this.close();
    $('#search-overlay').addEventListener('mousedown', (e) => { if (e.target.id === 'search-overlay') this.close(); });
    const run = debounce(async () => {
      const q = $('#search-input').value.trim();
      if (!q) { $('#search-results').innerHTML = ''; return; }
      try {
        const d = await API.get('/search?q=' + encodeURIComponent(q));
        const items = [
          ...d.films.map(f => `<a class="search-res" href="#/film/${esc(f.slug)}" data-close-search>
            <img src="${esc(f.poster)}" alt=""><div><b>${esc(f['title_' + LANG] || f.title_ky)}</b>
            <div class="muted small">${f.year} · ${esc(L(f.genre))} · ${f.runtime} ${t('min')}</div></div></a>`),
          ...d.people.map(p => `<div class="search-res"><div style="width:42px;height:42px;border-radius:50%;
            background:#2a303a;display:grid;place-items:center;font-weight:800;color:var(--gold-2)">${esc(p.name_ky[0])}</div>
            <div><b>${esc(p['name_' + LANG] || p.name_ky)}</b>
            <div class="muted small">${p.role === 'director' ? t('director') : t('cast')}</div></div></div>`),
          ...d.cinemas.map(c => `<div class="search-res"><div style="width:42px;height:42px;border-radius:10px;
            background:#232a34;display:grid;place-items:center">🏛</div><div><b>${esc(c.name)}</b>
            <div class="muted small">${esc(c.city)} · ${esc(c.address)}</div></div></div>`),
        ];
        $('#search-results').innerHTML = items.length ? items.join('') : emptyState(t('empty'), '🔍');
        $$('[data-close-search]').forEach(a => a.onclick = () => this.close());
      } catch (e) { /* үнсүз */ }
    }, 220);
    $('#search-input').addEventListener('input', run);
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); this.open(); }
      if (e.key === 'Escape') { this.close(); Modal.close(); }
      if (e.key === 'Enter' && $('#search-overlay').classList.contains('open')) {
        const first = $('.search-res', $('#search-results'));
        if (first && first.tagName === 'A') first.click();
      }
    });
  }
};

/* ------------------------------ Демек --------------------------------- */
window.addEventListener('DOMContentLoaded', async () => {
  translateStatic();
  renderLangSwitch();
  SearchOverlay.bind();
  $('#newsletter-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await API.post('/newsletter', { email: e.target.email.value.trim() });
      $('#newsletter-msg').textContent = '✓ ' + t('saved');
      $('#newsletter-msg').style.color = '#6fdca0';
      e.target.reset();
    } catch (err) {
      $('#newsletter-msg').textContent = err.message;
      $('#newsletter-msg').style.color = '#ff9382';
    }
  };
  $('#city-select').onchange = (e) => {
    localStorage.setItem('kinokg-city', e.target.value);
    toast(e.target.value);
  };
  const savedCity = localStorage.getItem('kinokg-city');
  if (savedCity) $('#city-select').value = savedCity;
  $('#burger').onclick = () => {
    Modal.open(`<div class="head"><h2>${t('menu')}</h2><button class="x" data-close>✕</button></div>
      <div class="stack">
        <a class="btn btn-outline" href="#/">${t('home')}</a>
        <a class="btn btn-outline" href="#/films">${t('films')}</a>
        <a class="btn btn-outline" href="#/cinemas">${t('cinemas')}</a>
        <a class="btn btn-outline" href="#/showtimes">${t('sessions')}</a>
        <a class="btn btn-outline" href="#/account/tickets">${t('myTickets')}</a>
        <a class="btn btn-outline" href="#/about">${t('about')}</a>
      </div>`, { width: 420, onMount(box) { $$('a', box).forEach(a => a.onclick = () => Modal.close()); } });
  };
  await Auth.refresh();
  try {
    const [home, genres] = await Promise.all([API.get('/home'), API.get('/genres')]);
    State.home = home; State.genres = genres;
    State.cities = [...new Set(home.tonight.map(x => x.cinema_name))];
  } catch (e) { console.warn(e); }
  Router.add('/', Pages.home);
  Router.add('/films', Pages.films);
  Router.add('/film', Pages.film);
  Router.add('/cinemas', Pages.cinemas);
  Router.add('/showtimes', Pages.showtimes);
  Router.add('/about', Pages.about);
  Router.add('/book', Booking.start.bind(Booking));
  Router.add('/checkout', Booking.checkout.bind(Booking));
  Router.add('/seats', Booking.start.bind(Booking)); // эски шилтеме
  Router.add('/order', Booking.order.bind(Booking));
  Router.add('/account', Account.shell.bind(Account));
  Router.add('/account/tickets', Account.shell.bind(Account));
  Router.add('/account/orders', Account.shell.bind(Account));
  Router.add('/account/watchlist', Account.shell.bind(Account));
  Router.add('/account/settings', Account.shell.bind(Account));
  Router.add('/reset', Account.reset.bind(Account));
  Router.add('/admin', Admin.page.bind(Admin));
  if (!location.hash) location.hash = '#/';
  Router.render();
});
