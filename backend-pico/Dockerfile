# Always-on MQTT <-> Supabase bridge worker for the Guardian SMD.
# Deploy on Railway, Fly.io, a Render *background worker*, or any Docker host.
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

# Long-lived worker — no web port. It holds a persistent MQTT connection.
CMD ["python", "-m", "app.main"]
