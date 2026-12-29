# 1. Overview

## Context

Student associations bring the campus to life. To fund their activities they sell products in
their colours (hoodies, mugs, goodies) and tickets for their parties and galas. Today these sales
are run by hand: orders come by message or through an online form, payment is in cash during an
opening hour, and a list kept by hand tells who paid for what. Stock is tracked from memory,
some orders get lost, and an association has no simple way to know what a sale brought in.

**Mini E-Commerce** is one online shop shared by every association of the campus. Each
association puts its products on sale and manages its own stock. A student browses the catalog
of all the associations, fills one cart and pays online, then collects the order at the premises
of the association with a pickup code.

This is subject 9 of the A3 project of the DevOps 1 course (Master in Computer Science, SIGLIS,
UPPA), "Mini E-Commerce for Associations". The application is the support: the goal of the
course is a complete DevOps workflow around it, with containers, continuous integration and
delivery, automated tests and monitoring.

The payment is **simulated**: no real card is charged and no card number reaches the server.
The emails of the shop are caught by Mailpit and never reach a real inbox. Everything else works
as in a real shop.

## Goals

| Type | Goal |
|---|---|
| Functional | Students find, order and pay for the products and tickets of every association in one place, then pick them up easily. Each association manages its products, stock and orders, and follows its sales. |
| Technical | NestJS REST API, Vue 3 frontend, MySQL whose schema only changes through migrations; everything in Docker containers, started by one Docker Compose command. |
| DevOps | Git workflow with branches and pull requests; a CI/CD chain that tests, scans, builds and publishes the images on every change; unit, integration, end-to-end, accessibility and load tests; monitoring with Prometheus and Grafana. |

## Scope

**Required by the subject**, all delivered and marked "Subject" in the
[user stories](03-user-stories.md): the product catalog, the product details, a cart kept in the
browser, a checkout with a simulated payment, and the management of the products by an
administrator.

**Added** to meet the real needs of the associations: several associations, each with its own
manager; pickup on the campus with a code; sizes and colours with their own stock; event tickets;
emails (order ready, forgotten password, back in stock); invoices; favorites; dashboards; the
rights of the users on their personal data (GDPR export and deletion).

**Out of scope**, on purpose: real payment, home delivery, real-time chat and translation of the
interface.

## Actors

| Actor | Description |
|---|---|
| **Visitor** | Anyone not logged in. Browses the catalog and the associations, fills a cart kept in the browser, registers or logs in. |
| **Customer** | A registered, logged-in student. Everything a visitor does, plus: pay, follow and cancel orders, show the pickup code or the ticket, keep favorites, be told when a product is back in stock, manage the account and its data. |
| **Association manager** | A board member of one association, attached to exactly one. Manages the products and the orders of that association and sees its dashboard; can act on no other association. |
| **Administrator** | The team running the platform. Manages the associations, the users and their roles, every product and every order, and sees the dashboard of the whole platform. |
| **Email service** (secondary) | Never starts an action; the shop uses it to tell a customer that an order is ready, that a product is back in stock, or to send a link to choose a new password. |

The role is held by the account and checked by the server on every request; the interface only
hides what a role cannot do. Public registration always creates a customer: the first
administrator comes from the seeds, and then gives the roles.

A customer is a visitor who logged in, and inherits everything a visitor does. In the same way,
an administrator has everything a manager has, on every association instead of one. These
generalizations appear in the [use case diagram](02-use-cases.md).
