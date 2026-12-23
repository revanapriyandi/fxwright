import { ACCOUNT } from './account';
import { ACTIVITY } from './activity';
import { AGENT } from './agent';
import { AGENTS } from './agents';
import { DATA } from './data';
import { PLAN } from './plan';
import { PLAYBOOK } from './playbook';
import { AI } from './ai';
import { CHART } from './chart';
import { CONNECTIONS } from './connections';
import { CONNECT } from './connect';
import { DESK } from './desk';
import { FIELDS } from './fields';
import { LAB } from './lab';
import { LEANS } from './leans';
import { MARKET } from './market';
import { MONEY } from './money';
import { NEWS } from './news';
import { OVERVIEW } from './overview';
import { PRICES } from './prices';
import { ROOM } from './room';
import { SETTINGS } from './settings';
import { SETUP } from './setup';
import { SHARED } from './shared';
import { STARTUP } from './startup';
import { STRATEGIES } from './strategies';
import { TOOLS } from './tools';

/** Indonesian texts by their English original. */
export const ID: Partial<Record<string, string>> = {
  ...SHARED,
  ...CONNECTIONS,
  ...AI,
  ...CHART,
  ...AGENT,
  ...AGENTS,
  ...ROOM,
  ...LEANS,
  ...LAB,
  ...DATA,
  ...PLAN,
  ...PLAYBOOK,
  ...NEWS,
  ...PRICES,
  ...ACCOUNT,
  ...DESK,
  ...CONNECT,
  ...OVERVIEW,
  ...MARKET,
  ...MONEY,
  ...STRATEGIES,
  ...ACTIVITY,
  ...TOOLS,
  ...FIELDS,
  ...SETTINGS,
  ...SETUP,
  ...STARTUP,
};
