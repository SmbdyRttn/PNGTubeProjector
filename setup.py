import setuptools
from pathlib import Path 

with open('README.md', 'r', encoding='utf-8') as README, open('VERSION', 'r', encoding='utf-8') as VERSION:
    setup = {"readme":README.read(), "version":VERSION.readline().strip()}

setuptools.setup(name='PNGTubeProjector', 
                 version=setup['version'], author='SmbdyRttn', 
                 author_email='shotgunshellproducktions@gmail.com', 
                 packages=['PNGTubeProjector'],
                 package_dir={'PNGTubeProjector': '.'},
                 package_data={'PNGTubeProjector': ['data/server.b64',
                                                   'source/control/main.htm',
                                                   'source/control/script.js',
                                                   'source/control/styles.css',
                                                   'source/output/main.htm',
                                                   'source/output/script.js',
                                                   'source/output/styles.css']},
                 include_package_data=False,
                 description='A PNGTuber application designed for OBS Studio', 
                 long_description=setup['readme'],
                 long_description_content_type='text/markdown', 
                 url='https://github.com/SmbdyRttn/PNGTubeProjector', 
                 license='BSD-1-Clause', 
                 python_requires='>=3.8', 
                 install_requires=[])
