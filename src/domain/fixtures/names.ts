// Test fixture: the default category names (the app injects ko.builtinCategory; src/domain cannot import it).
import type { CategoryNames } from '../taxonomy';

export const NAMES: CategoryNames = {
  'income.salary': '월급',
  'income.side': '부수입',
  'income.dividend': '배당·이자',
  'income.other': '기타 수입',
  'expense.food': '식비',
  'expense.housing': '주거·통신',
  'expense.transport': '교통',
  'expense.shopping': '쇼핑',
  'expense.leisure': '여가',
  'expense.health': '의료',
  'expense.education': '교육',
  'expense.other': '기타',
};
