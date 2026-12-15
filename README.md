# Hoang Minh Quan · Portfolio

**[View portfolio at quanhoang.io.vn](https://quanhoang.io.vn/)**

Personal portfolio featuring product case studies, experience, awards, credentials and testimonials.

## Build locally

From the repository root, run the following command with Node.js.

```sh
node render.cjs
```

Open `dist/index.html` in a browser. The build uses Node.js built-ins and requires no package installation. Images and videos are served from `dist/media/`. Embedded demos hosted on other sites need an internet connection.

## Edit the site

- Update the page and project content in `layout.html` and `projects.json`.
- Edit the visual design in `style.css` and interactions in `site.js`.
- Place portfolio assets in `media/`. The build copies referenced files to the output and prepares WebM clips with `video.cjs`.
- Run the build again after making changes. Only publish `dist/`.

## Vercel

Import this repository with the project root set to the repository root. The build command and output directory are defined in [vercel.json](vercel.json).

## License

The [MIT License](LICENSE) applies only to original source code owned by Hoang Minh Quan, including the HTML structure, styles, scripts and build tools.

The license excludes written portfolio content, case studies, testimonials, photographs, videos, certificates, logos, brand assets and all other material in `media/`. These materials remain subject to the rights of their respective owners. Third-party code retains its own license.
