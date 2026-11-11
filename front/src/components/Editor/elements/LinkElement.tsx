import { PlateElement, type PlateElementProps } from "@platejs/core/react";
import { useLink } from "@platejs/link/react";
import type { TLinkElement } from "platejs";

export const LinkElement = (props: PlateElementProps) => {
    const { element } = props;
    const { props: linkProps } = useLink({
        element: element as TLinkElement,
    });

    return (
        <PlateElement
            as="a"
            {...props}
            {...linkProps}
            style={{
                color: "#B9BEEC",
                textDecoration: "underline",
                textUnderlineOffset: "2px",
            }}
        />
    );
};
