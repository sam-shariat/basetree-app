import { defineStyle, defineStyleConfig } from '@chakra-ui/styled-system';

const popVariant = defineStyle((props) => {
  const { colorScheme: c } = props;
  return {
    bg: `${c}.500`,
    fontWeight: 'semibold',
    color: c === 'dark' || c === 'darker' ? 'white' : 'gray.800',
    borderRadius: 'none',
    transition: 'transform 0.15s ease-out, background 0.15s ease-out',
    _dark: {
      bg: `${c}.200`,
      color: c === 'dark' || c === 'darker' ? 'white' : 'gray.800',
    },

    _hover: {
      transform: 'scale(1.05, 1.05)',
      bg: `${c}.600`,

      _dark: {
        bg: `${c}.300`,
      },
    },

    _active: {
      bg: `${c}.700`,
      transform: 'scale(1, 1)',

      _dark: {
        bg: `${c}.400`,
      },
    },
  };
});

const borderVariant = defineStyle((props) => {
  const { colorScheme: c } = props;
  return {
    bg: `${c}.300`,
    fontWeight: 'semibold',
    marginY: 0.5,
    color: c === 'dark' ? 'white' : 'black',
    borderRadius: 'none',
    transition: 'none',
    border: '3px solid black',
    position: 'relative',
    boxShadow: '1px 1px 0px 0px black, 2px 2px 0px 0px black, 3px 3px 0px 0px black',
    _dark: {
      bg: `${c}.200`,
      color: c === 'dark' ? 'white' : 'gray.800',
    },

    _hover: {
      bg: `${c}.400`,
      _dark: {
        bg: `${c}.300`,
      },
    },

    _active: {
      bg: `${c}.500`,
      boxShadow: 'none',
      top: '4px',
      left: '4px',
      _dark: {
        bg: `${c}.400`,
      },
    },
  };
});

const fillVariant = defineStyle((props) => {
  const { colorScheme: c } = props;
  return {
    bg: `transparent`,
    fontWeight: 'semibold',
    color: 'gray.800',
    border: '1px solid',
    overflow: 'hidden',
    borderColor: `${c}.500`,
    position: 'relative',
    zIndex: 1,
    _dark: {
      bg: `transparent`,
      borderColor: `${c}.400`,
      color: `${c}.400`,
      _before: {
        bg: `${c}.400`,
      }
    },

    _before: {
      content: '""',
      position: 'absolute',
      left: 0,
      top: 0,
      width: '100%',
      height: '100%',
      bg: `${c}.500`,
      transform: 'translateX(-100%)',
      transition: 'transform 0.3s ease-out, all 0.3s ease-out',
      zIndex: -1,
      _dark: {
        bg: `${c}.500`,

      }
    },

    _hover: {
      color: c === 'light' || c === 'yellow' || c === 'cyan' ? 'black' : 'white',
      _before: {
        transform: 'translateX(0)',
      },
      _dark: {
        bg: `transparent`,
        color: c === 'light' || c === 'yellow' || c === 'cyan' || c === 'gray' ? 'black' : 'white',
      },
    },

    _active: {
      bg: `${c}.700`,
      transform: 'scale(.95, .95)',
      color: c === 'light' || c === 'yellow' || c === 'cyan' ? 'black' : 'white',

      _dark: {
        bg: `${c}.400`,
        color: c === 'light' || c === 'yellow' || c === 'cyan' ? 'black' : 'white',
      },
    },
  };
});

const border2Variant = defineStyle((props) => {
  const { colorScheme: c } = props;
  return {
    bg: `${c}.300`,
    fontWeight: 'semibold',
    marginY: .5,
    color: c === 'dark' ? 'white' : 'gray.800',
    border: '1px solid black',
    transition: 'all 0.3s ease-in-out',
    boxShadow: `0 0 0 0 black`,
    _dark: {
      bg: `${c}.200`,
      color: c === 'dark' ? 'white' : 'gray.800',
    },

    _hover: {
      transform: 'translateY(-4px) translateX(-2px)',
      boxShadow: '2px 5px 0 0 black',
    },

    _active: {
      transform: 'translateY(2px) translateX(1px)',
      boxShadow: '0 0 0 0 black',
    },
  };
});

const softVariant = defineStyle((props) => {
  const { colorScheme: c } = props;
  const isNeutral = c === "light" || c === "dark" || c === "gray";
  return {
    bg: isNeutral ? "rgba(255, 255, 255, 0.08)" : `${c}.500`,
    bgGradient: undefined,
    fontWeight: "600",
    color: c === "light" ? "white" : isNeutral ? "white" : "white",
    border: "1px solid",
    borderColor: isNeutral ? "rgba(255, 255, 255, 0.14)" : `${c}.400`,
    boxShadow: "none",
    transition: "background 0.15s ease, border-color 0.15s ease, transform 0.15s ease",
    _light: {
      bg: c === "dark" ? "rgba(15, 23, 42, 0.08)" : isNeutral ? "rgba(15, 23, 42, 0.06)" : `${c}.50`,
      color: isNeutral ? "gray.900" : `${c}.700`,
      borderColor: isNeutral ? "rgba(15, 23, 42, 0.12)" : `${c}.200`,
    },
    _dark: {
      bg: c === "light" ? "rgba(255, 255, 255, 0.12)" : isNeutral ? "rgba(255, 255, 255, 0.07)" : `${c}.900`,
      color: isNeutral ? "white" : `${c}.200`,
      borderColor: isNeutral ? "rgba(255, 255, 255, 0.16)" : `${c}.700`,
    },
    _hover: {
      transform: "translateY(-1px)",
      bg: isNeutral ? "rgba(255, 255, 255, 0.14)" : `${c}.600`,
      _light: {
        bg: isNeutral ? "rgba(15, 23, 42, 0.1)" : `${c}.100`,
      },
      _dark: {
        bg: isNeutral ? "rgba(255, 255, 255, 0.14)" : `${c}.800`,
      },
    },
  };
});

const glassVariant = defineStyle((props) => {
  const { colorScheme: c } = props;
  return {
    bg: c === "light" ? "rgba(255, 255, 255, 0.16)" : "rgba(16, 21, 30, 0.56)",
    backdropFilter: "blur(14px)",
    fontWeight: "600",
    color: "white",
    border: "1px solid rgba(255, 255, 255, 0.22)",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
    transition: "all 0.15s ease",
    _hover: {
      bg: c === "light" ? "rgba(255, 255, 255, 0.24)" : "rgba(16, 21, 30, 0.74)",
      borderColor: "rgba(255, 255, 255, 0.36)",
      transform: "translateY(-1px)",
    },
  };
});

const minimalVariant = defineStyle((props) => {
  const { colorScheme: c } = props;
  return {
    bg: "transparent",
    fontWeight: "600",
    border: "1px solid",
    borderColor: c === "light" ? "rgba(255, 255, 255, 0.22)" : c === "dark" ? "rgba(15, 23, 42, 0.2)" : `${c}.400`,
    boxShadow: "none",
    transition: "all 0.15s ease",
    _hover: {
      bg: c === "light" ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.06)",
      borderColor: c === "light" ? "rgba(255, 255, 255, 0.45)" : `${c}.300`,
    },
  };
});

export const buttonTheme = defineStyleConfig({
  baseStyle: {
    fontFamily: "body", fontWeight: "600", borderRadius: "9px",
    transition: "background .15s ease, border-color .15s ease, transform .15s ease",
    _focusVisible: { outline: "2px solid var(--bt-accent)", outlineOffset: "3px", boxShadow: "none" },
  },
  sizes: {
    sm: { h: "44px", minW: "44px", fontSize: "13px" },
    md: { h: "44px", minW: "44px", fontSize: "14px" },
    lg: { h: "48px", minW: "48px", fontSize: "15px" },
  },
  variants: {
    soft: softVariant,
    glass: glassVariant,
    minimal: minimalVariant,
    pop: popVariant,
    border: borderVariant,
    border2: border2Variant,
    fill: fillVariant,
  },
});
