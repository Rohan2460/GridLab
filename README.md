pip install -r requirements.txt

Create and seed database (do this on db updates) 
python -m api.db.init_db

Run server
fastapi dev

Info: After database changes run this
python -m api.db.init_db

For podman 

podman create --name lab-sandbox --init alpine:3.25.1 sleep 300

for its api
podman system service -t 0

---

Codemirror bundle guide https://codemirror.net/examples/bundle/