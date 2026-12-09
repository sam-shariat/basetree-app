import {
  Flex,
  IconButton,
  Input,
  InputGroup,
  InputLeftAddon,
  InputRightElement,
  Text,
  Tooltip,
  useColorMode,
  useMediaQuery,
} from '@chakra-ui/react';
import { Metamask } from 'components/logos';
import { ethAtom } from 'core/atoms';
import { useAtom } from 'jotai';
import { RiFileCopy2Line } from 'react-icons/ri';
import React from 'react';
import { ConnectWalletButton } from 'components/walletConnect';

export default function EthAddressInput() {
  

  return (
    <ConnectWalletButton />
  );
}
