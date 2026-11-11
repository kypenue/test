API_PREFIX_V1 = "/api/v1"
AUTH_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_SECONDS = 60 * 60 * 24 * 120

TIME_FORMAT = "%Y-%m-%d %H:%M:%S"
TIME_FORMAT_BIRTH_DATE = "%d.%m.%Y"

NOT_ENOUGH_PERMISSIONS_MSG = "Недостаточно прав для выполнения действия"
NOT_FOUND_MSG = "Объект не найден"
ACCOUNT_NOT_FOUND_MSG = "Игровой аккаунт не найден"
ACCOUNT_LIMIT_PER_USER = 12
ACCOUNT_LIMIT_REACHED_MSG = f"Достигнут лимит игровых аккаунтов: {ACCOUNT_LIMIT_PER_USER}"
ACCOUNT_DUPLICATE_MSG = "Такой игровой аккаунт уже добавлен"
ACCOUNT_USED_MSG = "Аккаунт уже использовался в турнирах и не может быть удалён"
UPLOAD_ERROR_MSG = "Ошибка при загрузке файла"
TOURNAMENT_NOT_REGISTERED_MSG = "Для доступа необходимо быть зарегистрированным на турнир"

MATCH_RESULT_PROHIBITED_MSG = "Вам недоступно редактирование результатов для данного матча"
MATCH_RESULT_PROHIBITED_FOR_FINISHED_MSG = "Недоступно редактирование результатов для подтверждённого матча"
MATCH_RESULT_TOO_MANY_ITEMS_MSG = "Более двух результатов для матча"
MATCH_RESULT_ORGANIZER_FILLED_MSG = "Организатор уже ввёл результаты данного матча"

MATCH_COMPLAINT_PROHIBITED_MSG = "Вам недоступно создание жалобы по данному матчу"

SERIES_FEEDBACK_ALREADY_EXISTS_MSG = "Вы уже оставляли обратную связь для данной серии"
SERIES_FEEDBACK_NO_MATCHES_MSG = "Не удалось оставить обратную связь, так как в данной серии нет матчей"

# telegram verification messages
TG_ACCOUNT_VERIFIED = (
    "✅ Аккаунт был успешно подтвержден! Вы можете перейти обратно на сайт."
)
TG_TOKEN_NOT_FOUND_MSG = (
    "❗К сожалению, что-то пошло не так... Попробуйте получить новую ссылку для верификации аккаунта."
)
TG_ANOTHER_USERNAME_SPECIFIED_MSG = (
    "❗Произошла ошибка верификации. Вы указали аккаунт «{specified}», однако юзернейм текущего аккаунта – «{received}»."
    "\n\nВы можете получить новую ссылку для данного юзернейма или перейти по текущей под указанным аккаунтом."
)
TG_TOKEN_ALREADY_USED_MSG = (
    "❗К сожалению, данная ссылка уже была использована. Попробуйте получить новую."
)
TG_TOKEN_EXPIRED_MSG = (
    "❗К сожалению, время жизни данной ссылки истекло. Попробуйте получить новую."
)
TG_USER_ALREADY_EXISTS_MSG = (
    "❗Ошибка верификации. Данный телеграм уже привязан к другому аккаунту."
)
TG_UNKNOWN_ERROR_MSG = (
    "❗К сожалению, что-то пошло не так... Попробуйте получить новую ссылку для верификации аккаунта."
)

# telegram /support form messages
TG_SUPPORT_INTRO_MSG = (
    "📩 Отправить сообщение в поддержку\n\n"
    "Мы отвечаем в рабочее время в течение 4 часов.\n\n"
    "Как вас зовут?"
)
TG_SUPPORT_ASK_EMAIL_MSG = "Ваш email:"
TG_SUPPORT_ASK_TG_LOGIN_MSG = (
    "Ваш telegram (необязательно). Если хотите пропустить этот шаг — отправьте «-»."
)
TG_SUPPORT_ASK_MESSAGE_MSG = "Опишите ваш вопрос или проблему:"
TG_SUPPORT_INVALID_EMAIL_MSG = (
    "❗Похоже, это не похоже на email. Попробуйте ещё раз, например: name@example.com"
)
TG_SUPPORT_CANCELLED_MSG = "Отправка сообщения в поддержку отменена."
TG_SUPPORT_NOTHING_TO_CANCEL_MSG = "Сейчас нет активной заявки, которую можно было бы отменить."
TG_SUPPORT_SUCCESS_MSG = (
    "✅ Спасибо! Ваша заявка принята, мы ответим вам в рабочее время в течение 4 часов."
)
TG_SUPPORT_CANCEL_BUTTON = "❌ Отменить"
