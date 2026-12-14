import { visibleBlocks } from "core/lib/blocks/knowledge";
import Link from "./Link";
import { Box, Stack } from "@chakra-ui/react";
import { LinkIcon } from "components/logos";
import { capFirstLetter, setOrderInCustomLinks } from "core/utils";
import { CustomLink } from "types";
import { IPFS_IMAGE_URI } from "core/utils/constants";

interface Props {
  json: any;
  color?: string;
  title?: string;
}

export default function Links({ json, color, title }: Props) {
  const links = setOrderInCustomLinks(visibleBlocks(Array.isArray(json?.links) ? [...json.links] : []));

  return (
    <>
      {links.length > 0 && (
        <Stack gap={3} w={"100%"} align={"center"}>
          {/* @ts-ignore */}
          {links.map((item, ind) => (
            <Box
              id={`block-${item.id}`}
              overflow="visible" width="100%"
              key={item.id || `item-${ind}`}
            >
              <Link
                key={`item-${item.type}-${item.title}`}
                title={capFirstLetter(item.title)}
                url={String(item.url)}
                type={item.type}
                color={color ? color : "default"}
                icon={
                  <LinkIcon
                    type={item.styles?.icon ?? item.type}
                    line
                    size={
                      String(item.styles?.icon).includes(IPFS_IMAGE_URI)
                      ? item.styles?.size
                      : item.styles?.size === "sm"
                      ? "24px"
                      : item.styles?.size === "lg"
                      ? "36px"
                      : "28px"
                    }
                  />
                }
                image={item.image}
                content={item.content}
                styles={item.styles}
              />
            </Box>
          ))}
        </Stack>
      )}
    </>
  );
}
