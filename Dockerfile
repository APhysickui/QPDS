FROM python:3.14-slim
WORKDIR /app

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=8080
COPY requirements-minimal.txt ./
RUN pip install --no-cache-dir -r requirements-minimal.txt
COPY backend/ ./backend/
COPY frontend/assets/fonts/ ./frontend/assets/fonts/
COPY frontend/index.html frontend/*.js frontend/*.css ./frontend/

USER 10001:10001
EXPOSE 8080
CMD ["gunicorn", "backend.api.app:app"]
