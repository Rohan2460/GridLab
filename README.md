Install requirements
```
pip install -r requirements.txt
npm install 
```

Create and seed database (do this on db model updates) \
Run the bash script `db_script.sh` or delete the db file, start fastapi and run 

```
python -m tests.db
```

Run server and UI
```
fastapi dev
npm run dev
```

---

Podman 

Base container used as sandbox
```
mkdir gridlab_workspace
podman create --name lab-sandbox --init -v ./gridlab_workspace:/home alpine:3.25.1 sleep 300

```
Start podman API service
```
podman system service -t 0 
```
---

Codemirror bundle guide https://codemirror.net/examples/bundle/ \
Podman: https://pypi.org/project/podman/