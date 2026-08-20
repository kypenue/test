import multiprocessing

bind = "0.0.0.0:8000"
workers = 2
worker_class = "uvicorn.workers.UvicornWorker"
log_level = "info"
wsgi_app = "cuply_api:cuply_app"
max_requests = 500
max_requests_jitter = 50
timeout = 30
reload = True


def post_fork(server, worker):
    """
    Даёт каждому воркеру номер его слота (0..workers-1) через переменную
    окружения, вместо `os.getpid() % N` в коде приложения — PID не
    гарантирует уникальность остатка между воркерами, и несколько
    воркеров могли одновременно посчитать себя "воркером 0" и
    параллельно запускать задачи, которые должны выполняться только
    в одном экземпляре (например, синхронизацию Telegram username).

    worker.age — счётчик рождения воркера (0, 1, 2, ... и дальше растёт
    при каждом рестарте), поэтому берём остаток от общего числа воркеров,
    чтобы слот 0 стабильно доставался ровно одному активному воркеру
    и после рестартов.
    """
    import os
    os.environ["GUNICORN_WORKER_ID"] = str(worker.age % server.cfg.workers)
