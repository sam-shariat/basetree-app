import { Box, Flex, Stack, Text } from "@chakra-ui/react";
import React, { useEffect, ReactNode } from "react";
import ManageSocial from "./ManageSocial";
import { useAtom, useAtomValue } from "jotai";
import { useLineIconsAtom, socialsArrayAtom } from "core/atoms";
import { LinkIcon } from "components/logos";
import { SortableContainer, SortableElement } from "react-sortable-hoc";
import { arrayMoveImmutable } from "array-move";
import AddSocialButton from "./AddSocialButton";
import { arrayRemove } from "core/utils";
import { SortableItemProps, SortableConProps } from "types";
import { getSocialTitle } from "core/utils/constants";

const SortableCon = SortableContainer<SortableConProps>(
  ({ children }: { children: ReactNode }) => (
    <ul style={{ margin: 0, padding: 0 }}>{children}</ul>
  )
);

// @ts-ignore
const SortableItem = SortableElement<SortableItemProps>(
  ({ children }: { children: ReactNode }) => (
    <li
      style={{
        listStyleType: "none",
        padding: 0,
        margin: "10px 0",
      }}
    >
      {children}
    </li>
  )
);

interface Props {
  json: any;
}

export default function ManageSocials({ json }: Props) {
  const useLineIcons = useAtomValue(useLineIconsAtom);
  const [socialsArray, setSocialsArray] = useAtom(socialsArrayAtom);

  const setUrl = (name: string, value: string) => {
    setSocialsArray(
      socialsArray.map((item) =>
        item.key === name ? { key: item.key, value } : item
      )
    );
  };

  const removeUrl = (index: number) => {
    setSocialsArray(arrayRemove(socialsArray, index));
  };

  useEffect(() => {
    const _socials: { key: string; value: string }[] = [];
    if (json?.socials) {
      for (const key in json.socials) {
        if (json.socials[key]) {
          _socials.push({ key, value: json.socials[key] });
        }
      }
    }
    setSocialsArray(_socials);
  }, [json?.socials]);

  const onSortEnd = ({
    oldIndex,
    newIndex,
  }: {
    oldIndex: number;
    newIndex: number;
  }) => {
    setSocialsArray(arrayMoveImmutable(socialsArray, oldIndex, newIndex));
  };

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
    >
      <Stack spacing={3}>
        <Flex align="center" justify="space-between">
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Social Accounts ({socialsArray.length})
          </Text>
          <Text fontSize="12px" color="var(--bt-ink-muted)">
            Saved as standard ENS keys
          </Text>
        </Flex>

        <AddSocialButton />

        {socialsArray.length === 0 ? (
          <Box
            py={8}
            px={4}
            textAlign="center"
            rounded="10px"
            bg="var(--bt-bg)"
            border="1px dashed var(--bt-border-strong)"
          >
            <Text fontSize="14px" color="var(--bt-ink-muted)">
              No social handles added yet. Add X, Farcaster, GitHub, or other profiles above.
            </Text>
          </Box>
        ) : (
          <SortableCon onSortEnd={onSortEnd} useDragHandle>
            <>
              {socialsArray.map(
                (item, index) =>
                  item.key && (
                    <SortableItem key={`item-${item.key}`} index={index}>
                      <ManageSocial
                        icon={
                          <LinkIcon
                            line={useLineIcons}
                            type={String(
                              getSocialTitle(item.key)
                            ).toLowerCase()}
                          />
                        }
                        title={String(getSocialTitle(item.key))}
                        url={String(item.value)}
                        setUrl={setUrl}
                        ind={index}
                        removeUrl={removeUrl}
                      />
                    </SortableItem>
                  )
              )}
            </>
          </SortableCon>
        )}
      </Stack>
    </Box>
  );
}
