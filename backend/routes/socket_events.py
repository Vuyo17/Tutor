from flask_socketio import emit, join_room, leave_room


def register_socket_events(socketio):
    @socketio.on('connect')
    def on_connect(auth):
        pass  # Rooms are joined via explicit events

    @socketio.on('register_user')
    def on_register_user(data):
        user_id = data.get('userId', '')
        if user_id:
            join_room(f'user_{user_id}')

    @socketio.on('join_session')
    def on_join_session(data):
        session_id = data.get('sessionId', '')
        user_id = data.get('userId', '')
        user_name = data.get('userName', 'Unknown')

        if not session_id or not user_id:
            return

        room = f'session_{session_id}'
        join_room(room)

        emit('presence_update', {
            'userId': user_id,
            'userName': user_name,
            'action': 'joined',
        }, to=room, include_self=False)

    @socketio.on('leave_session')
    def on_leave_session(data):
        session_id = data.get('sessionId', '')
        user_id = data.get('userId', '')
        user_name = data.get('userName', 'Unknown')

        if not session_id:
            return

        room = f'session_{session_id}'
        leave_room(room)

        emit('presence_update', {
            'userId': user_id,
            'userName': user_name,
            'action': 'left',
        }, to=room, include_self=False)

    @socketio.on('whiteboard_delta')
    def on_whiteboard_delta(data):
        session_id = data.get('sessionId', '')
        scene = data.get('scene')

        if not session_id or scene is None:
            return

        room = f'session_{session_id}'
        emit('whiteboard_delta', {
            'scene': scene,
            'senderId': data.get('senderId', ''),
        }, to=room, include_self=False)

    @socketio.on('typing_start')
    def on_typing_start(data):
        session_id = data.get('sessionId', '')
        user_name = data.get('userName', '')

        if not session_id:
            return

        emit('typing_update', {
            'userName': user_name,
            'isTyping': True,
        }, to=f'session_{session_id}', include_self=False)

    @socketio.on('typing_stop')
    def on_typing_stop(data):
        session_id = data.get('sessionId', '')
        user_name = data.get('userName', '')

        if not session_id:
            return

        emit('typing_update', {
            'userName': user_name,
            'isTyping': False,
        }, to=f'session_{session_id}', include_self=False)

    @socketio.on('disconnect')
    def on_disconnect():
        pass
