import { CommonActions } from '@react-navigation/native';

type NestedTabName = 'akcja' | 'biuro';

/**
 * Resets a nested tab's stack back to its true root `index` screen using
 * `CommonActions.reset`. Unlike `StackActions.popToTop()`, this also fixes
 * stacks where a deep route (e.g. `testy-kpp` or `karty-ratownicze`) ended up
 * at index 0 instead of `index`.
 */
export function resetNestedTabStack(navigation: any, tabName: NestedTabName): void {
  const state = navigation?.getState?.();
  if (!Array.isArray(state?.routes)) return;

  const tabRoute = state.routes.find((route: any) => route?.name === tabName);
  const nestedState = tabRoute?.state;
  const routes = nestedState?.routes;

  if (!nestedState?.key || !Array.isArray(routes) || routes.length === 0) {
    return;
  }

  const isAlreadyCleanRoot = routes.length === 1 && routes[0]?.name === 'index';
  if (isAlreadyCleanRoot) {
    return;
  }

  navigation.dispatch({
    ...CommonActions.reset({
      index: 0,
      routes: [{ name: 'index' }],
    }),
    target: nestedState.key,
  });
}

export function resetAllNestedStacks(navigation: any): void {
  resetNestedTabStack(navigation, 'akcja');
  resetNestedTabStack(navigation, 'biuro');
}
