// What is said. "him" speaks on the left, "her" on the right, like the two paddles.
import { bar } from './time.js';

const L = (from, to, who, text) => ({ a: bar(from), z: bar(to), who, text });
export const LINES = [
  L(1.6, 3.0, 'him', 'Ten all. Next point wins.'),
  L(3.4, 4.4, 'her', 'And then?'),
  L(4.6, 5.6, 'him', 'Then bed.'),
  L(6.0, 7.6, 'her', 'Then I won’t miss.'),
  L(9.0, 10.6, 'him', 'It’s late. We’ll finish it tomorrow.'),
  L(11.5, 13.0, '', 'She kept the ball.'),

  L(14.6, 16.0, '', 'He stood in front of her and took the hits.'),
  L(16.4, 17.9, 'her', 'Dad. I can do this myself.'),
  L(18.6, 19.8, 'him', 'I know.'),

  L(20.8, 22.2, '', 'Same house. Different hours.'),
  L(22.6, 23.9, 'him', 'Are you home for dinner?'),
  L(24.2, 25.5, 'her', 'Just leaving!'),

  L(27.6, 28.8, 'him', 'Slow down!'),
  L(29.1, 30.7, 'her', 'I can’t. It only scrolls one way.'),
  L(31.0, 32.2, 'him', 'It’s still ten all!'),
  L(32.5, 34.0, 'her', 'When I’m back!'),
  L(35.7, 37.0, '', 'The sofa had grown.'),

  L(45.0, 46.4, '', 'One Christmas, she did come home.'),
  L(46.8, 47.9, 'her', 'Dad? Press start.'),
  L(48.3, 49.2, 'her', '… Dad?'),
  L(49.4, 50.4, '', 'Fast asleep.'),
  L(50.6, 51.9, '', 'She left the ball on his side.'),

  L(60.5, 61.4, '', 'Twenty years went by.'),
  L(61.5, 62.5, 'sys', 'Kid64 has come online.'),

  L(64.4, 65.7, 'her', 'You kept it.'),
  L(66.1, 67.2, 'him', 'Ten all.'),
  L(67.6, 69.0, 'her', 'Next point wins. Then bed.'),
  L(69.3, 70.6, 'him', 'Then I won’t miss.'),
  L(71.7, 72.9, 'her', 'You’re running!'),
  L(73.4, 74.8, 'him', 'In here I can.'),
  L(81.2, 83.4, '', 'Nobody has missed yet.'),
];
export const lineAt = (t) => LINES.find((l) => t >= l.a && t < l.z) || null;
