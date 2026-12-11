import React from 'react';
import '!style-loader!css-loader!./welcome-screen.css';
import logo from './blocks-orbit-logo.svg';
const h = React.createElement;
const icons = {blocks: '+', junior: '*', python: 'Py', notebook: '[]', ml: 'ML', studio: '3D', paint: 'P'};
const Card = ({age, description, icon, onOpen, title}) => h('button', {
    type: 'button', className: `orbit-welcome-card${onOpen ? ' orbit-welcome-card-active' : ''}`,
    disabled: !onOpen, onClick: onOpen, 'aria-label': onOpen ? `Open ${title}` : `${title}, coming soon`
}, age && h('span', {className: 'orbit-welcome-age'}, age),
h('span', {className: `orbit-welcome-icon orbit-welcome-icon-${icon}`, 'aria-hidden': true}, icons[icon]),
h('span', {className: 'orbit-welcome-card-content'}, h('strong', null, title), h('span', {className: 'orbit-welcome-description'}, description)),
onOpen ? h('span', {className: 'orbit-welcome-open'}, `Open ${title}`) : h('span', {className: 'orbit-welcome-soon'}, 'Coming later'));
export default function WelcomeScreen({onOpenBlocks, onOpenJunior, onOpenPython, onOpenNotebook, onOpenPaint, onOpenXR, onOpenML}) {
    return h('main', {className: 'orbit-welcome', 'aria-labelledby': 'orbit-welcome-title'},
        h('section', {className: 'orbit-welcome-shell'},
            h('header', {className: 'orbit-welcome-header'}, h('img', {src: logo, alt: 'Blocks Orbit'}),
                h('h1', {id: 'orbit-welcome-title'}, 'What would you like to create?'),
                h('p', null, 'Choose a workspace to start learning and building.')),
            h('section', {className: 'orbit-welcome-section'}, h('h2', null, 'Block coding'),
                h('div', {className: 'orbit-welcome-grid'},
                    h(Card, {age: 'Ages 7+', icon: 'blocks', title: 'Blocks', onOpen: onOpenBlocks, description: 'Build projects by snapping together programming blocks.'}),
                    h(Card, {age: 'Ages 4+', icon: 'junior', title: 'Junior Blocks', onOpen: onOpenJunior, description: 'A simpler block workspace for early learners.'}))),
            h('section', {className: 'orbit-welcome-section'}, h('h2', null, 'Text coding'),
                h('div', {className: 'orbit-welcome-grid'},
                    h(Card, {age: 'Ages 12+', icon: 'python', title: 'Python Editor', onOpen: onOpenPython, description: 'Write and run text-based Python programs.'}),
                    h(Card, {age: 'Ages 12+', icon: 'notebook', title: 'Python Notebook', onOpen: onOpenNotebook, description: 'Explore Python in a notebook workspace.'}))),
            h('section', {className: 'orbit-welcome-section'}, h('h2', null, 'Explore and create'),
                h('div', {className: 'orbit-welcome-grid'},
                    h(Card, {age: 'Ages 12+', icon: 'ml', title: 'Machine Learning', onOpen: onOpenML, description: 'Collect examples, train models, and use them in projects.'}),
                    h(Card, {age: 'Ages 12+', icon: 'studio', title: '3D and XR Studio', onOpen: onOpenXR, description: 'Create interactive 3D, augmented-reality, and VR scenes.'}))),
            h('section', {className: 'orbit-welcome-tools'}, h('h2', null, 'More tools'),
                h(Card, {icon: 'paint', title: 'Paint', onOpen: onOpenPaint, description: 'Draw, edit, and export artwork for your projects.'})),
            h('p', {className: 'orbit-welcome-footer'}, 'Create with blocks, Python, drawing, 3D scenes, and machine learning. ', h('a', {href:'/credits.html',target:'_blank',rel:'noopener'}, 'Credits & licenses'))));
}
