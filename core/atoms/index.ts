import { atom, useAtom } from 'jotai';
import { atomFamily, atomWithStorage } from 'jotai/utils';
import { importBlocks } from '../lib/blocks/model';
import { initialAuthState } from './initialState';
import {
  BG_COLORS,
  BG_IMAGES,
  IPFS_URLS,
  MINT_OPEN,
  SOCIALS,
} from 'core/utils/constants';
import {
  PrimaryName,
  CustomLink,
  ObjectItem,
  Styles,
  TalentPassport,
} from 'types';
import type { Chain } from 'viem';
import { base } from 'viem/chains';
import { BasenameAiConfig, DEFAULT_AI_CONFIG } from 'core/lib/ai/config';

export const accountAtom = atom<any>({});
export const primaryNameAtom = atom<string>('');
export const ethPrimaryNameAtom = atom<PrimaryName>({ name: '' });
export const jsonAtom = atom<any>(undefined);
export const nftJsonAtom = atom<any>(undefined);
export const networkIdAtom = atom<number>(1);
export const nameAtom = atom('');
export const chainAtom = atom<Chain>(base);
export const claimingNameAtom = atom('');
export const pathAtom = atom('');
export const titleAtom = atom('');
export const skillsAtom = atom('');
export const passportAtom = atom<any>(undefined);
export const noticeAtom = atom('');
export const subtitleAtom = atom('');
export const btcAtom = atom('');
export const ethAtom = atom('');
export const bioAtom = atom('');
export const avatarAtom = atom('');
export const headerAtom = atom('');
export const editingAvatarAtom = atom('');
export const editingAvatarFileAtom = atom<File | undefined >(undefined);
export const editedAvatarAtom = atom(false);
export const mintOpenAtom = atom(MINT_OPEN);
export const avatarNftAtom = atom('');
export const avatarShapeAtom = atom('round');
export const avatarSizeAtom = atom('md');
export const nftsNetworkAtom = atom('base');
export const addressAtom = atom('');
export const targetAtom = atom('');
export const jsonHashAtom = atom('');
export const lightModeAtom = atom<boolean>(false);
export const isStyledAtom = atom<boolean>(false);
export const balanceAtom = atom('0');
export const bgColorAtom = atom(BG_COLORS[0].color);
export const headerColorAtom = atom('#0052FF1A');
export const buttonBgColorAtom = atom('blue');
export const roundAtom = atom('lg');
export const variantAtom = atom('soft');
export const fontAtom = atom('Space Grotesk');
export const containerColorAtom = atom('');
export const socialsAtom = atom(SOCIALS);
export const socialsArrayAtom = atom<ObjectItem[]>([]);
export const walletsArrayAtom = atom<ObjectItem[]>([]);
const blockItemsAtom = atom<CustomLink[]>([]);
export const linksAtom = atom(
  get => get(blockItemsAtom),
  (get, set, update: CustomLink[] | ((previous: CustomLink[]) => CustomLink[])) => {
    const next = typeof update === 'function' ? update(get(blockItemsAtom)) : update;
    set(blockItemsAtom, importBlocks(next));
  }
);
// Compatibility alias: existing callers now address a single canonical list.
export const linksArrayAtom = linksAtom;
export const earlyAdopterContractAtom = atom<any>(undefined);
export const raffleContractAtom = atom<any>(undefined);
export const nftContractAtom = atom<any>(undefined);
export const isConnectedAtom = atom(false);
export const connectedAccountAtom = atom('');
export const hydratedAtom = atom<boolean>(false);
export const useLineIconsAtom = atom<boolean>(false);
export const showDomainAtom = atom<boolean>(true);
export const headerModeAtom = atom<boolean>(false);
export const horizontalSocialAtom = atom<boolean>(true);
export const showSkillsAtom = atom<boolean>(true);
export const showScoreAtom = atom<boolean>(true);
export const showOnChainScoreAtom = atom<boolean>(true);
export const showAiChatAtom = atom<boolean>(true);
export const aiConfigAtom = atom<BasenameAiConfig>(DEFAULT_AI_CONFIG);
export const showSocialProfilesAtom = atom<boolean>(true);
export const scoreTypeAtom = atom<string>('modal');
export const onchainScoreTypeAtom = atom<string>('modal');
export const horizontalWalletsAtom = atom<boolean>(false);
export const socialButtonsAtom = atom<boolean>(false);
export const walletButtonsAtom = atom<boolean>(true);
export const showAllNftsAtom = atom<boolean>(false);
export const enableDonationsAtom = atom<boolean>(false);
export const enablePaymentsAtom = atom<boolean>(false);
export const openAddLinkAtom = atom<boolean>(false);
export const openAddNftAtom = atom<boolean>(false);
export const nftTypeAtom = atom<string>('');
export const signMessageAtom = atom<string>('');
export const addLinkTypeAtom = atom<string>('');
export const addLinkTitleAtom = atom<string>('');
export const addLinkUrlAtom = atom<string>('');
export const addLinkImageAtom = atom<string>('');
export const addLinkContentAtom = atom<string>('');
export const addLinkStylesAtom = atom<Styles>({});
export const openAddSocialAtom = atom<boolean>(false);
export const openAddAtom = atom<boolean>(false);
export const openImportAtom = atom<boolean>(false);
export const openImportLinktreeAtom = atom<boolean>(false);
export const openRegisterAtom = atom<boolean>(false);
export const openModalAtom = atom<boolean>(false);
export const openEmbedModalAtom = atom<boolean>(false);
export const openAddWalletAtom = atom<boolean>(false);
export const mobileViewAtom = atom<boolean>(true);
export const ipfsGatewayAtom = atom<string>(IPFS_URLS[0]);
export const secretAtom = atomWithStorage<`0x${string}`>('secret', '0x0');
export const manageListViewAtom = atomWithStorage<boolean>('manageListView', true);
export const nftSmallerViewAtom = atomWithStorage<boolean>('nftSmallerView', false);
export const authAtom = atomWithStorage('user', initialAuthState);
export const localeAtom = atomWithStorage<string>('locale', 'en');
export const colorModeAtom = atomWithStorage<string>('colorM', 'dark');
export const tourStepAtom = atomWithStorage<number>('tourStep',0);
export const tourOpenAtom = atomWithStorage<boolean>('tourOpen',false);
export const signRequestAtom = atom<boolean>(false);
export const signHashAtom = atomWithStorage<string>('sighHash','');
export const signDateAtom = atomWithStorage<number>('signDate',0);
export const networkAtom = atomWithStorage<string>('_network','');
export const twitterAuthAtom = atomWithStorage<string>('_RHUwRHV6aUJCYnE0djhXUVR3akJ5ekFUcHdhWVB','');
export const twitterVerifiedAtom = atomWithStorage<string>('_dHdpdHRlclZlcmlmaWVkdHRlclZldHRlcl','');
export const twitterFollowedAtom = atomWithStorage<string>('_aXNVc2VyRm9sbG93aW5n2VyRm9sbG9','');
export const twitterRetweetedAtom = atomWithStorage<string>('_aGFzVXNlclJldHdlZXRlZDAxdHdlZ','');
export const uploadedImages = atomWithStorage<string>('_RTBkamhYVVZSM2FrSjVla0ZVY0hkaFdWQkhU','');

export const pendingUploadsAtom = atom(0);
export const selectedBlockIdAtom = atom<string | null>(null);

export const openStudioAssistantAtom = atom(false);

export const openProfileDetailsAtom = atom(false);

export const inboxCountAtom = atom<number>(0);

export const studioTabAtom = atom<number>(0);
