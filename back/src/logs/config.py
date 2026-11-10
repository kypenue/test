import os

log_config = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "default": {
            "format": "[{asctime}] {message}",
            "style": "{",
        },
        "detailed": {
            "format": "[{asctime}] {levelname} {pathname}@{lineno} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "level": "DEBUG",
            "formatter": "default",
            "class": "logging.StreamHandler",
            "stream": "ext://sys.stderr",
        },
        "file": {
            "level": "INFO",
            "formatter": "detailed",
            # concurrent-log-handler сериализует запись и ротацию между
            # процессами: gunicorn-воркеры больше не теряют строки при
            # переименовании файла (обычный RotatingFileHandler не умеет
            # этого делать).
            "class": "concurrent_log_handler.ConcurrentRotatingFileHandler",
            "filename": os.environ["LOG_FILE"],
            "maxBytes": 1024 * 1024 * 100,  # 100 Mb
            "backupCount": 5,  # максимум 600 Mb на лог
            "use_gzip": True,  # старые логи сжимаем: потолок ещё ниже
        },
    },
    "loggers": {
        "cuply": {
            "level": "INFO",
            "handlers": ["console", "file"],
        },
    },
}
