export function parseRoom(value, expectedCode) {
  const s=value?.state;
  if(!value||!/^[A-F0-9]{12}$/.test(value.code)||
     (expectedCode&&value.code!==expectedCode)||
     ![1,2].includes(value.count)||![0,1].includes(value.seat)||value.seat>=value.count||
     !Number.isSafeInteger(value.revision)||value.revision<0||
     !s||!Array.isArray(s.b)||s.b.length!==24||![0,1].includes(s.turn)||
     !Array.isArray(s.bar)||s.bar.length!==2||!Array.isArray(s.off)||s.off.length!==2||
     !Array.isArray(s.dice)||![null,0,1].includes(s.winner)) return null;
  return value;
}

export function roomErrorCode(error,status) {
  const known=['not_found','room_full','unauthorized','stale','waiting','not_your_turn','illegal','try_again','origin_denied'];
  if(known.includes(error))return error;
  const msg=String(error||'').toLowerCase();
  if(/room full|room is full/.test(msg))return 'room_full';
  if(/not your turn or stale|stale state|room changed/.test(msg))return 'stale';
  if(/not your turn|wait for your turn/.test(msg))return 'not_your_turn';
  if(status===404)return 'not_found';
  if(status===401||status===403)return 'unauthorized';
  if(status===400)return 'illegal';
  return 'try_again';
}

export function pollDelay(failures,room) {
  if(failures>0)return Math.min(30000,1500*2**Math.min(failures,5));
  return room?.count===2&&room.seat===(room.state.offer?1-room.state.turn:room.state.turn)?6000:1500;
}
