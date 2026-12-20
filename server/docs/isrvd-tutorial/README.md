# 用 isrvd 上传并部署一个站点

本教程手把手演示：把一个静态网站打包成 zip，在 isrvd 面板里部署成 Docker 容器，再通过 APISIX 发布到 `https://yokel.pro/hello/`。全程只用网页操作，不需要登录服务器。

服务器约定（所有服务都要遵守）：

- 服务一律以容器运行，**compose 里不写 `ports:`**，容器不直接对外暴露端口；
- 容器加入 Docker 网络 `sdnet`，APISIX 通过「容器名:端口」访问它；
- 每个服务占用一个二级路径，如 `/hello/`、`/blog/`。

本目录里的示例素材：

| 文件 | 说明 |
| --- | --- |
| `hello-site.zip` | 演示站点压缩包，可直接用来练手 |
| `demo-site/html/` | 压缩包的源文件 |

下文统一用 `hello` 作为服务名，部署你自己的站点时，把所有 `hello` 换成你的名字即可（只用小写字母、数字和 `-`）。

---

## 第 0 步：准备站点压缩包

站点文件放在一个名为 `html` 的文件夹里，入口页面叫 `index.html`：

```
html/
├── index.html
├── about.html
└── style.css
```

在 Windows 上右键 `html` 文件夹 →「压缩为 ZIP 文件」，得到的 zip 最外层就是 `html/` 目录。

> **页面里的链接必须用相对路径。** 站点挂在 `/hello/` 下，写 `href="style.css"`、`href="about.html"`、`href="./"` 才能正确解析；写成 `/style.css` 会指到域名根目录，结果就是 404。

## 第 1 步：登录 isrvd

打开 <https://yokel.pro/isrvd/>，输入管理员账号和密码登录。登录框下方的地球图标可以切换界面语言。

![登录 isrvd](images/01-login.png)

## 第 2 步：打开「单机容器」部署页

左侧菜单 **Compose 部署 → 单机容器**。左边的编辑框写 `compose.yml`，右边写 `.env`（这里用不到），底部「附加文件」用来上传 zip。

![单机容器部署页](images/02-compose-empty.png)

## 第 3 步：填写 compose.yml 并上传 zip

把下面的内容粘贴到 `compose.yml` 编辑框：

```yaml
name: hello

services:
  web:
    image: nginx:alpine
    container_name: hello
    restart: unless-stopped
    # isrvd 解压出的文件权限是 600，启动时先改成所有人可读
    command: ["sh", "-c", "chmod -R a+rX /usr/share/nginx/html && exec nginx -g 'daemon off;'"]
    volumes:
      - ./html:/usr/share/nginx/html
    networks:
      - sdnet

networks:
  sdnet:
    external: true
```

逐行说明：

| 配置 | 作用 |
| --- | --- |
| `name: hello` | 项目名，必填。部署时 isrvd 会创建项目目录 `/srv/isrvd/container/hello/` |
| `container_name: hello` | 容器名，后面配置 APISIX 时按这个名字找到容器 |
| `command: ...` | isrvd 解压 zip 时会把文件权限设成 `600`，nginx 读不了，会返回 403。这一行让容器每次启动时先把文件改成可读，再启动 nginx |
| `./html:/usr/share/nginx/html` | 把 zip 解压出的 `html/` 目录挂成 nginx 的网站根目录。**挂载用 `./` 开头的相对路径**，表示项目目录下的子目录 |
| `networks: sdnet` | 加入 `sdnet` 网络，APISIX 才能访问到它 |
| 没有 `ports:` | 不对外映射端口，访问只能经过 APISIX |

然后点右下角的 **上传 zip**，选择你的站点压缩包（练手可以用 `hello-site.zip`）。上传后按钮会显示文件名：

![填好 compose 并选择 zip](images/03-compose-filled.png)

## 第 4 步：部署

点右上角橙色的 **部署** 按钮。服务器第一次使用某个镜像时需要先拉取，可能要等一两分钟，按钮转圈时不要关闭页面。

成功后右上角会提示「hello 部署成功」，页面自动跳到「容器」列表。`hello` 状态为 `running`，端口一栏只显示 `80/tcp`（没有 `0.0.0.0:xxx->` 的映射），说明容器没有对外暴露端口：

![部署成功](images/04-compose-deployed.png)

到这一步，容器已经运行，但外网还访问不到，下面配置 APISIX 路由。

## 第 5 步：新建主路由 `/hello/*`

左侧菜单 **APISIX 网关 → 路由**，点右上角 **新建路由**。

**基本信息：**

- 名称：`hello`
- 描述：随便写，方便以后辨认
- URI：`/hello/*`
- Host：留空（匹配所有域名）

![路由基本信息](images/05-route-basic.png)

**上游配置：** 选「内联上游节点」，在 Host 下拉框里输入 `hello`，列表会按网络列出正在运行的容器，选中 `hello`，端口会自动填成 `80 / tcp`：

![选择上游容器](images/06-route-upstream.png)

**插件配置：** 展开「高级选项」，把插件配置的 JSON 改成：

```json
{
  "proxy-rewrite": {
    "regex_uri": ["^/hello/(.*)", "/$1"]
  }
}
```

它的作用是去掉路径前缀：浏览器访问 `/hello/about.html`，nginx 收到的是 `/about.html`。填对之后编辑框上方会出现 `proxy-rewrite` 标签：

![配置 proxy-rewrite 插件](images/07-route-plugin.png)

点 **新建** 保存。

## 第 6 步：新建补斜杠路由 `/hello`

用户访问 `https://yokel.pro/hello`（结尾没有 `/`）时，浏览器会把页面里的 `style.css` 解析成 `/style.css`，样式和链接就失效了。所以再建一条路由，把 `/hello` 跳转到 `/hello/`。

再次点 **新建路由**：

- 名称：`hello-slash`
- URI：`/hello`
- 上游配置：选「空上游」
- 插件配置：

```json
{
  "redirect": {
    "uri": "/hello/",
    "ret_code": 301
  }
}
```

![补斜杠跳转路由](images/08-route-slash.png)

点 **新建** 保存。

## 第 7 步：检查路由列表

路由列表里应该能看到 `hello` 和 `hello-slash` 两条，右上角统计都是「启用」：

![路由列表](images/09-routes-list.png)

## 第 8 步：访问站点

浏览器打开 <https://yokel.pro/hello>，会自动跳转到 `https://yokel.pro/hello/` 并显示站点首页，HTTPS 证书已经由网关统一配置好：

![站点上线](images/10-site-result.png)

---

## 更新站点内容

左侧菜单 **本机管理 → 文件管理**，依次进入 `container → hello → html`，这里就是网站根目录。可以直接「上传文件」覆盖，或者点文件右侧的编辑按钮在线修改：

![在文件管理中更新站点文件](images/11-filer-site.png)

上传新文件后，到 **Docker 服务 → 容器** 里重启一次 `hello`，让启动命令重新修正文件权限。如果只是在线编辑已有文件，不需要重启。

## 下线站点

1. **APISIX 网关 → 路由**：删除 `hello` 和 `hello-slash`；
2. **Docker 服务 → 容器**：删除 `hello` 容器；
3. （可选）**文件管理**：删除 `container/hello` 目录。

## 部署其他应用时的要点

- **用现成镜像的应用**（例如一个监听 3000 端口的 Node 服务）：compose 里写 `image`、加入 `sdnet`、不写 `ports`；路由的上游选这个容器，端口填应用监听的端口。
- **应用自己支持子路径**（可以配置 base path 为 `/myapp/`）：不要加 `proxy-rewrite` 插件，让请求原样带着前缀转给应用。
- **命令行方式**：在服务器上执行 `sudo /opt/infra/bin/apisix-publish.sh hello hello:80`，一条命令就能建好第 5、6 步的两条路由（同时开启 WebSocket）。耗时长的接口可以加 `PROXY_TIMEOUT=600` 调大超时。

## 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| 页面显示 `403 Forbidden` | nginx 读不到文件。检查 compose 里有没有那行 `chmod` 启动命令；上传新文件后重启容器 |
| 部署报错 `bind source path does not exist` | 挂载路径写成了绝对路径（如 `/data/...`）。改用 `./` 开头的相对路径，指向项目目录 |
| 页面没有样式、链接 404 | 页面里用了 `/` 开头的绝对路径，或者第 6 步的补斜杠路由没建 |
| 返回 `502 Bad Gateway` | 容器没在运行、没加入 `sdnet`，或者路由里的容器名、端口写错了 |
| 返回 `404 Route Not Found` | 没有路由匹配这个地址，检查路由的 URI 是否写对、是否启用 |
