from waitress import serve

from app import create_app

app = create_app()

if __name__ == "__main__":
    # 127.0.0.1 : accessible uniquement depuis ce PC, via Apache
    serve(app, host="127.0.0.1", port=8888, threads=4)