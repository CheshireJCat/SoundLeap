import { type ClassValue, clsx } from "clsx";
import qs from "qs";
import { matchPath, type useLocation, type useNavigate } from "react-router";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type Params = Partial<
  Record<keyof URLSearchParams, string | number | null | undefined>
>;

export function createQueryString(
  params: Params,
  searchParams: URLSearchParams,
) {
  const newSearchParams = new URLSearchParams(searchParams?.toString());

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) {
      newSearchParams.delete(key);
    } else {
      newSearchParams.set(key, String(value));
    }
  }

  return newSearchParams.toString();
}

export function formatDate(
  date: Date | string | number,
  opts: Intl.DateTimeFormatOptions = {},
) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: opts.month ?? "long",
    day: opts.day ?? "numeric",
    year: opts.year ?? "numeric",
    ...opts,
  }).format(new Date(date));
}

export interface Payload<T = unknown> {
  ok: boolean;
  msg: string;
  msgTimeout?: number;
  data: T;
  status: number;
  errors?: {
    [propName: string]: string;
  };
}

export const isCurrentUrlFunc = (props: {
  location: ReturnType<typeof useLocation>;
}) => {
  return (to: string, item?: { path?: string }): boolean => {
    if (item?.path) {
      const pathname = `${item.path}`;
      return !!matchPath(props.location.pathname, pathname);
    }

    const link = to;
    let pathname = link;
    let search = "";
    const idx = link.indexOf("?");
    if (~idx) {
      pathname = link.substring(0, idx);
      search = link.substring(idx);
    }
    const isMatch = matchPath(props.location.pathname, pathname);
    if (search) {
      if (!(isMatch && location.search)) {
        return false;
      }
      const currentQuery = qs.parse(location.search.substring(1));
      const query = qs.parse(search.substring(1));

      return Object.keys(query).every(
        (key) => query[key] === currentQuery[key],
      );
    }
    if (isMatch) {
      return true;
    }

    return false;
  };
};

export const jumpToFunc = (props: {
  navigation: ReturnType<typeof useNavigate>;
  isCurrentUrl: (to: string) => boolean;
}) => {
  const { isCurrentUrl } = props;

  return (
    to: string,
    action?: { actionType?: string; blank?: boolean; target?: string },
  ) => {
    if (to === "goBack") {
      return props.navigation(-1);
    }

    if (isCurrentUrl(to) && action && action.actionType !== "url") {
      return;
    }

    if (action && action.actionType === "url") {
      // 对于内部跳转链接不是相对于域名跳转的，统一改成绝对路径
      // const redirectLink = changeRelativeLink2Absolute(to);
      if (action.blank) {
        window.open(to, "_blank");
      } else {
        window.location.href = to;
      }
      return;
    }
    if (
      action?.blank ||
      action?.target === "_blank" // Nav配置{target: "_blank"/"_self"}
    ) {
      // 对于内部跳转链接不是相对于域名跳转的，统一改成绝对路径
      // const redirectLink = changeRelativeLink2Absolute(to);
      window.open(to, "_blank");
      return;
    }

    if (/^https?:\/\//.test(to)) {
      window.location.href = to;
    } else {
      props.navigation(to);
    }
  };
};
