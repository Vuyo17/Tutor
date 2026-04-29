import os

from flask import Flask, jsonify
from flask_cors import CORS

from extensions import socketio
from models.storage import initialize_data_files
from routes.auth import auth_blueprint
from routes.bookings import bookings_blueprint
from routes.direct_messages import direct_messages_blueprint
from routes.messages import messages_blueprint
from routes.notifications import notifications_blueprint
from routes.recordings import recordings_blueprint
from routes.reviews import reviews_blueprint
from routes.sessions import sessions_blueprint
from routes.socket_events import register_socket_events
from routes.users import users_blueprint
from routes.whiteboard import whiteboard_blueprint


def create_app():
    app = Flask(__name__)
    CORS(app, resources={r'/api/*': {'origins': ['http://localhost:5173', 'http://127.0.0.1:5173']}})

    socketio.init_app(
        app,
        cors_allowed_origins=['http://localhost:5173', 'http://127.0.0.1:5173'],
        async_mode='threading',
    )

    initialize_data_files()
    app.register_blueprint(auth_blueprint, url_prefix='/api')
    app.register_blueprint(bookings_blueprint, url_prefix='/api')
    app.register_blueprint(direct_messages_blueprint, url_prefix='/api')
    app.register_blueprint(messages_blueprint, url_prefix='/api')
    app.register_blueprint(notifications_blueprint, url_prefix='/api')
    app.register_blueprint(recordings_blueprint, url_prefix='/api')
    app.register_blueprint(reviews_blueprint, url_prefix='/api')
    app.register_blueprint(sessions_blueprint, url_prefix='/api')
    app.register_blueprint(users_blueprint, url_prefix='/api')
    app.register_blueprint(whiteboard_blueprint, url_prefix='/api')

    register_socket_events(socketio)

    @app.get('/api/health')
    def health_check():
        return jsonify({'status': 'ok'})

    return app


app = create_app()


if __name__ == '__main__':
    socketio.run(app, debug=os.environ.get('FLASK_DEBUG') == '1', port=5000)