/**
 * 五子棋服务端规则引擎（服务端权威）
 * 棋盘序列化：15x15 → 225 字符串（'0' 空 / '1' 黑 / '2' 白），按行存储
 */
export const GOMOKU_SIZE = 15;

export type Board = number[][];

export function boardFromString(s: string): Board {
  const flat = (s || '').padEnd(GOMOKU_SIZE * GOMOKU_SIZE, '0').slice(0, GOMOKU_SIZE * GOMOKU_SIZE);
  const board: Board = [];
  for (let r = 0; r < GOMOKU_SIZE; r++) {
    const row: number[] = [];
    for (let c = 0; c < GOMOKU_SIZE; c++) row.push(Number(flat[r * GOMOKU_SIZE + c]) || 0);
    board.push(row);
  }
  return board;
}

export function boardToString(board: Board): string {
  return board.map((row) => row.join('')).join('');
}

export function emptyBoardString(): string {
  return '0'.repeat(GOMOKU_SIZE * GOMOKU_SIZE);
}

export function isValidCoord(x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < GOMOKU_SIZE && y < GOMOKU_SIZE;
}

/** 落子 (x,y) 后该色是否形成五连（横/竖/两斜） */
export function checkWin(board: Board, x: number, y: number, color: number): boolean {
  const dirs: Array<[number, number]> = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];
  for (const [dx, dy] of dirs) {
    let count = 1;
    for (const sign of [1, -1]) {
      let nx = x + dx * sign;
      let ny = y + dy * sign;
      while (nx >= 0 && ny >= 0 && nx < GOMOKU_SIZE && ny < GOMOKU_SIZE && board[ny][nx] === color) {
        count++;
        nx += dx * sign;
        ny += dy * sign;
      }
    }
    if (count >= 5) return true;
  }
  return false;
}

/** 房间码：6 位去混淆字符集 */
const CODE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

export function isValidRoomCode(code: string): boolean {
  return new RegExp(`^[${CODE_CHARS}]{6}$`).test(code);
}
