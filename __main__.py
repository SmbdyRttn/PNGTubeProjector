"""
# PNGTubeProjector/__main__.py 
#
# Entrypoint for Server Initialization
# 
# Copyright (c) 2026 SmbdyRttn All rights reserved.
# BSD-1-Clause
"""
import argparse #, server
from PNGTubeProjector import server

argp = argparse.ArgumentParser()
argp.add_argument('-log', '--logfile', default=None)

args = argp.parse_args()

if __name__ == '__main__':
    if not args.logfile:
        server.configure_logger()
    else:
        server.configure_logger(args.logfile)
    
    server.start()
