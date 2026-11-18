"""Правила никнеймов.

Никнейм — это публичная часть адреса профиля: https://cuply.pro/{nickname}.
Поэтому он должен состоять только из безопасных для URL символов, быть
достаточно длинным и не совпадать со служебными адресами сайта.

Список запрещённых слов взят из The Big Username Blocklist
(https://github.com/marteinn/The-Big-Username-Blocklist, MIT) и дополнен
маршрутами самого cuply.pro.
"""
import re


USERNAME_MIN_LENGTH = 4
USERNAME_MAX_LENGTH = 32

# Только латиница, цифры, нижнее подчёркивание и дефис.
USERNAME_PATTERN = re.compile(r"^[0-9A-Za-z_-]+$")

USERNAME_ALLOWED_CHARS_MESSAGE = (
    "Никнейм может содержать только латинские буквы, цифры, "
    "нижнее подчёркивание и дефис"
)
USERNAME_LENGTH_MESSAGE = (
    f"Никнейм должен содержать от {USERNAME_MIN_LENGTH} "
    f"до {USERNAME_MAX_LENGTH} символов"
)
USERNAME_RESERVED_MESSAGE = "Этот никнейм зарезервирован"
USERNAME_TAKEN_MESSAGE = "Этот никнейм уже занят"

# The Big Username Blocklist (list.txt, 542 слова).
_USERNAME_BLOCKLIST = """
.git
.htaccess
.htpasswd
.well-known
400
401
403
404
405
406
407
408
409
410
411
412
413
414
415
416
417
421
422
423
424
426
428
429
431
500
501
502
503
504
505
506
507
508
509
510
511
_domainkey
about
about-us
abuse
access
account
accounts
ad
add
admin
administration
administrator
ads
ads.txt
advertise
advertising
aes128-ctr
aes128-gcm
aes192-ctr
aes256-ctr
aes256-gcm
affiliate
affiliates
ajax
alert
alerts
alpha
amp
analytics
api
app
app-ads.txt
apps
asc
assets
atom
auth
authentication
authorize
autoconfig
autodiscover
avatar
backup
banner
banners
bbs
beta
billing
billings
blog
blogs
board
bookmark
bookmarks
broadcasthost
business
buy
cache
calendar
campaign
captcha
careers
cart
cas
categories
category
cdn
cgi
cgi-bin
chacha20-poly1305
change
channel
channels
chart
chat
checkout
clear
client
close
cloud
cms
com
comment
comments
community
compare
compose
config
connect
contact
contest
cookies
copy
copyright
count
cp
cpanel
create
crossdomain.xml
css
curve25519-sha256
customer
customers
customize
dashboard
db
deals
debug
delete
desc
destroy
dev
developer
developers
diffie-hellman-group-exchange-sha256
diffie-hellman-group14-sha1
disconnect
discuss
dns
dns0
dns1
dns2
dns3
dns4
docs
documentation
domain
download
downloads
downvote
draft
drop
ecdh-sha2-nistp256
ecdh-sha2-nistp384
ecdh-sha2-nistp521
edit
editor
email
enterprise
error
errors
event
events
example
exception
exit
explore
export
extensions
false
family
faq
faqs
favicon.ico
features
feed
feedback
feeds
file
files
filter
follow
follower
followers
following
fonts
forgot
forgot-password
forgotpassword
form
forms
forum
forums
friend
friends
ftp
get
git
go
graphql
group
groups
guest
guidelines
guides
head
header
help
hide
hmac-sha
hmac-sha1
hmac-sha1-etm
hmac-sha2-256
hmac-sha2-256-etm
hmac-sha2-512
hmac-sha2-512-etm
home
host
hosting
hostmaster
htpasswd
http
httpd
https
humans.txt
icons
images
imap
img
import
index
info
insert
investors
invitations
invite
invites
invoice
is
isatap
issues
it
jobs
join
js
json
keybase.txt
learn
legal
license
licensing
like
limit
live
load
local
localdomain
localhost
lock
login
logout
lost-password
m
mail
mail0
mail1
mail2
mail3
mail4
mail5
mail6
mail7
mail8
mail9
mailer-daemon
mailerdaemon
map
marketing
marketplace
master
me
media
member
members
message
messages
metrics
mis
mobile
moderator
modify
more
mx
mx1
my
net
network
new
news
newsletter
newsletters
next
nil
no-reply
nobody
noc
none
noreply
notification
notifications
ns
ns0
ns1
ns2
ns3
ns4
ns5
ns6
ns7
ns8
ns9
null
oauth
oauth2
offer
offers
online
openid
order
orders
overview
owa
owner
page
pages
partners
passwd
password
pay
payment
payments
paypal
photo
photos
pixel
plans
plugins
policies
policy
pop
pop3
popular
portal
portfolio
post
postfix
postmaster
poweruser
preferences
premium
press
previous
pricing
print
privacy
privacy-policy
private
prod
product
production
profile
profiles
project
projects
promo
public
purchase
put
quota
redirect
reduce
refund
refunds
register
registration
remove
replies
reply
report
request
request-password
reset
reset-password
response
return
returns
review
reviews
robots.txt
root
rootuser
rsa-sha2-2
rsa-sha2-512
rss
rules
sales
save
script
sdk
search
secure
security
select
services
session
sessions
settings
setup
share
shift
shop
signin
signup
site
sitemap
sites
smtp
sort
source
sql
ssh
ssh-rsa
ssl
ssladmin
ssladministrator
sslwebmaster
stage
staging
stat
static
statistics
stats
status
store
style
styles
stylesheet
stylesheets
subdomain
subscribe
sudo
super
superuser
support
survey
sync
sysadmin
system
tablet
tag
tags
team
telnet
terms
terms-of-use
test
testimonials
theme
themes
today
tools
topic
topics
tour
training
translate
translations
trending
trial
true
umac-128
umac-128-etm
umac-64
umac-64-etm
undefined
unfollow
unlike
unsubscribe
update
upgrade
usenet
user
username
users
uucp
var
verify
video
view
void
vote
vpn
webmail
webmaster
website
widget
widgets
wiki
wpad
write
www
www-data
www1
www2
www3
www4
you
yourname
yourusername
zlib
"""

# Собственные маршруты сайта: /{nickname} не должен их перекрывать.
_SITE_ROUTES = """
account
api
auth
brackets-test
contacts
cookies-policy
cuply
formats
games
missing
organizers
panel
personal-policy
privacy-policy
profile
rating
s
sentry-example-page
session-check
space
spaces
toss
tournaments
uploads
user
ws
"""

RESERVED_USERNAMES = frozenset(
    word.lower()
    for word in (_USERNAME_BLOCKLIST + "\n" + _SITE_ROUTES).split()
)

# Транслитерация кириллицы для миграции старых никнеймов. Новые никнеймы
# по-прежнему принимаются только латиницей; это нужно, чтобы старые ники
# вроде «Серёга» не превращались в «______», а становились «Serega».
CYRILLIC_TO_LATIN = {
    "а": "a",
    "б": "b",
    "в": "v",
    "г": "g",
    "д": "d",
    "е": "e",
    "ё": "e",
    "ж": "zh",
    "з": "z",
    "и": "i",
    "й": "y",
    "к": "k",
    "л": "l",
    "м": "m",
    "н": "n",
    "о": "o",
    "п": "p",
    "р": "r",
    "с": "s",
    "т": "t",
    "у": "u",
    "ф": "f",
    "х": "kh",
    "ц": "ts",
    "ч": "ch",
    "ш": "sh",
    "щ": "shch",
    "ъ": "",
    "ы": "y",
    "ь": "",
    "э": "e",
    "ю": "yu",
    "я": "ya",
    # Украинские и белорусские буквы, которые тоже встречаются в никах.
    "і": "i",
    "ї": "yi",
    "є": "ye",
    "ґ": "g",
    "ў": "u",
}


def transliterate_cyrillic(value: str) -> str:
    """Перевести кириллицу в латиницу, сохранив регистр.

    Некириллические символы остаются как есть: дальнейшую замену на «_»
    делает миграция/нормализация.
    """
    result: list[str] = []
    for char in value or "":
        replacement = CYRILLIC_TO_LATIN.get(char.lower())
        if replacement is None:
            result.append(char)
            continue
        if char.isupper() and replacement:
            replacement = replacement[0].upper() + replacement[1:]
        result.append(replacement)
    return "".join(result)


def normalize_username(value: str) -> str:
    """Убрать случайные пробелы по краям (пробелы внутри запрещены)."""
    return (value or "").strip()


def validate_username(value: str) -> str:
    """Проверить никнейм. Возвращает нормализованное значение.

    Сообщения на русском: они показываются пользователю как есть.
    """
    username = normalize_username(value)

    if not (USERNAME_MIN_LENGTH <= len(username) <= USERNAME_MAX_LENGTH):
        raise ValueError(USERNAME_LENGTH_MESSAGE)

    if not USERNAME_PATTERN.fullmatch(username):
        raise ValueError(USERNAME_ALLOWED_CHARS_MESSAGE)

    if username.lower() in RESERVED_USERNAMES:
        raise ValueError(USERNAME_RESERVED_MESSAGE)

    return username


def is_reserved_username(value: str) -> bool:
    return normalize_username(value).lower() in RESERVED_USERNAMES
