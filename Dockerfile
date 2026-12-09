# Build the React dashboard, then serve it from the API image.
FROM node:22-alpine AS dashboard
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

FROM python:3.11-slim
WORKDIR /app
COPY . .
COPY --from=dashboard /frontend/dist ./frontend/dist
RUN pip install --no-cache-dir ".[workers]"
EXPOSE 8000
CMD ["uvicorn","backend.app.main:app","--host","0.0.0.0","--port","8000"]
