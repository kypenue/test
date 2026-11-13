import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
// Тестовый контур собирается с NEXT_PUBLIC_APP_URL=http://localhost:18000.
// Этот адрес нужен браузеру для API. Оптимизацию next/image управляем
// отдельным флагом: в тесте и проде sharp установлен в runtime-образе,
// поэтому флаг выключен. Для локальной разработки без sharp можно выставить
// NEXT_IMAGE_UNOPTIMIZED=true.
const isLocalApi = /^https?:\/\/localhost(:\d+)?/.test(
    process.env.NEXT_PUBLIC_APP_URL ?? "",
);
const imagesUnoptimized = process.env.NEXT_IMAGE_UNOPTIMIZED === "true";

const nextConfig = {
    images: {
        unoptimized: imagesUnoptimized,
        remotePatterns: [
            {
                protocol: "https",
                hostname: "cuply.pro",
                pathname: "/api/**",
            },
            {
                protocol: "https",
                hostname: "www.cuply.pro",
                pathname: "/api/**",
            },
            // Тестовый контур: API отдаётся с localhost:18000 (см. .env.test)
            {
                protocol: "http",
                hostname: "localhost",
                port: "18000",
                pathname: "/api/**",
            },
        ],
    },
    // Бэкенд отдаёт относительные ссылки (photo_url = /api/v1/uploads/...).
    // На проде /api проксирует nginx на тот же домен, в тесте его нет, и
    // <img> уходил на фронт (404). Повторяем проксирование для тестового
    // контура: API — сервис `cuply` в сети docker compose.
    async rewrites() {
        if (!isLocalApi) {
            return [];
        }
        return [
            {
                source: "/api/:path*",
                destination: "http://cuply:8000/api/:path*",
            },
        ];
    },
    experimental: {
        webpackMemoryOptimizations: true,
        webpackBuildWorker: true,
    },
    compiler: {
        // removeConsole: {
        //     exclude: ["error", "warn"],
        // },
    },
    output: "standalone",
    webpack(config) {
        // Grab the existing rule that handles SVG imports
        const fileLoaderRule = config.module.rules.find((rule) =>
            rule.test?.test?.(".svg"),
        );

        config.module.rules.push(
            // Reapply the existing rule, but only for svg imports ending in ?url
            {
                ...fileLoaderRule,
                test: /\.svg$/i,
                resourceQuery: /url/, // *.svg?url
            },
            // Convert all other *.svg imports to React components
            {
                test: /\.svg$/i,
                issuer: fileLoaderRule.issuer,
                resourceQuery: {
                    not: [...fileLoaderRule.resourceQuery.not, /url/],
                }, // exclude if *.svg?url
                use: ["@svgr/webpack"],
            },
        );

        // Modify the file loader rule to ignore *.svg, since we have it handled now.
        fileLoaderRule.exclude = /\.svg$/i;

        return config;
    },
};

const sentryConfig = {
    // For all available options, see:
    // https://github.com/getsentry/sentry-webpack-plugin#options

    org: "sentry",
    project: "stage-cuply-frontend",
    sentryUrl: "https://sentry.thinkingoutloud.ru/",

    // Only print logs for uploading source maps in CI
    silent: !process.env.CI,

    // For all available options, see:
    // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

    // Upload a larger set of source maps for prettier stack traces (increases build time)
    widenClientFileUpload: true,

    // Automatically annotate React components to show their full name in breadcrumbs and session replay
    reactComponentAnnotation: {
        enabled: true,
    },

    // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
    // This can increase your server load as well as your hosting bill.
    // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
    // side errors will fail.
    // tunnelRoute: "/monitoring",

    // Hides source maps from generated client bundles
    hideSourceMaps: true,

    // Automatically tree-shake Sentry logger statements to reduce bundle size
    disableLogger: true,

    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,
};

// export default withSentryConfig(nextConfig, sentryConfig);
export default nextConfig;
